import { isParentLine } from "../domain/parentGraph";
import type { Relation } from "../domain/types";

/** 配偶・兄弟姉妹の線でつながり、隣り合わせに置く人物のまとまり */
interface Block {
  members: string[];
  /** 左端のx座標 */
  x: number;
}

type Links = ReadonlyMap<string, string[]>;

export interface RowMetrics {
  cardWidth: number;
  /** まとまりの中のカード間隔 */
  memberGap: number;
  /** まとまりどうしの間隔 */
  blockGap: number;
}

export interface PlacedRows {
  /** 段ごとの、左から順の人物ID */
  rows: string[][];
  /** カード中央のx座標（いちばん左のカードの左辺が0） */
  centerX: Map<string, number>;
}

const ORDER_SWEEPS = 8;
const ALIGN_SWEEPS = 12;

const mean = (values: number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

function groupPairs(pairs: [string, string][]): Map<string, string[]> {
  const result = new Map<string, string[]>();
  for (const [key, value] of pairs) {
    const list = result.get(key);
    if (list) list.push(value);
    else result.set(key, [value]);
  }
  return result;
}

/** 同じ段でつながる人物をまとめ、つながりの端から順に並べる */
function buildBlocks(
  ids: readonly string[],
  generations: ReadonlyMap<string, number>,
  connections: readonly Relation[],
): Block[] {
  const partners = groupPairs(
    connections
      .filter(
        (c) =>
          !isParentLine(c) &&
          generations.get(c.fromId) === generations.get(c.toId),
      )
      .flatMap(({ fromId, toId }): [string, string][] => [
        [fromId, toId],
        [toId, fromId],
      ]),
  );
  const visited = new Set<string>();
  const blocks: Block[] = [];

  const collect = (startId: string) => {
    if (visited.has(startId)) return;
    const members: string[] = [];
    const stack = [startId];
    while (stack.length > 0) {
      const id = stack.pop()!;
      if (visited.has(id)) continue;
      visited.add(id);
      members.push(id);
      stack.push(...[...(partners.get(id) ?? [])].reverse());
    }
    blocks.push({ members, x: 0 });
  };

  ids.filter((id) => (partners.get(id)?.length ?? 0) <= 1).forEach(collect);
  // 端のない、輪になったつながり
  ids.forEach(collect);
  return blocks;
}

/**
 * 段ごとの並び順とx座標を決める。
 * 線の交差が少ない並びを探してから、親と子の中央がそろうように寄せる。
 */
export function placeRows(
  ids: readonly string[],
  generations: ReadonlyMap<string, number>,
  connections: readonly Relation[],
  { cardWidth, memberGap, blockGap }: RowMetrics,
): PlacedRows {
  const parentLines = connections.filter(isParentLine);
  const parents: Links = groupPairs(parentLines.map((c) => [c.toId, c.fromId]));
  const children: Links = groupPairs(
    parentLines.map((c) => [c.fromId, c.toId]),
  );

  const blocks = buildBlocks(ids, generations, connections);
  const blockOf = new Map(
    blocks.flatMap((block) => block.members.map((id) => [id, block] as const)),
  );
  const widthOf = (block: Block) =>
    block.members.length * (cardWidth + memberGap) - memberGap;
  const offsetOf = (block: Block, id: string) =>
    block.members.indexOf(id) * (cardWidth + memberGap) + cardWidth / 2;
  const center = (id: string) => {
    const block = blockOf.get(id)!;
    return block.x + offsetOf(block, id);
  };

  // 親から子へたどった順を、最初の並びにする
  const rows: Block[][] = [];
  const queued = new Set<Block>();
  const enqueueWithDescendants = (start: Block) => {
    const stack = [start];
    while (stack.length > 0) {
      const block = stack.pop()!;
      if (queued.has(block)) continue;
      queued.add(block);
      const row = generations.get(block.members[0])!;
      while (rows.length <= row) rows.push([]);
      rows[row].push(block);
      const below = block.members.flatMap((id) => children.get(id) ?? []);
      stack.push(...below.map((id) => blockOf.get(id)!).reverse());
    }
  };
  blocks
    .filter((block) => block.members.every((id) => !parents.has(id)))
    .forEach(enqueueWithDescendants);
  blocks.forEach(enqueueWithDescendants);

  /** つながる相手の中央にそろう、まとまりの左端の位置 */
  const desiredX = (block: Block, links: Links) => {
    const targets = block.members.flatMap((id) =>
      (links.get(id) ?? []).map((other) => center(other) - offsetOf(block, id)),
    );
    return targets.length > 0 ? mean(targets) : block.x;
  };

  /** 並び順と間隔を守りながら、希望の位置にできるだけ近づける */
  const placeRow = (row: Block[], desired: number[]) => {
    let width = 0;
    const offsets = row.map((block) => {
      const offset = width;
      width += widthOf(block) + blockGap;
      return offset;
    });
    // 希望どおりに置くと重なる隣どうしを1つにまとめ、平均の位置に置く
    const pools: { sum: number; count: number }[] = [];
    row.forEach((_, i) => {
      pools.push({ sum: desired[i] - offsets[i], count: 1 });
      while (pools.length > 1) {
        const last = pools[pools.length - 1];
        const prev = pools[pools.length - 2];
        if (prev.sum / prev.count <= last.sum / last.count) break;
        prev.sum += last.sum;
        prev.count += last.count;
        pools.pop();
      }
    });
    let i = 0;
    for (const { sum, count } of pools) {
      for (let n = 0; n < count; n++, i++) row[i].x = sum / count + offsets[i];
    }
  };

  /** 両端の人物の親が左右逆なら、まとまりごと裏返す */
  const orient = (block: Block) => {
    if (block.members.length < 2) return;
    const first = parents.get(block.members[0]);
    const last = parents.get(block.members[block.members.length - 1]);
    if (first && last && mean(first.map(center)) > mean(last.map(center))) {
      block.members.reverse();
    }
  };

  const sweep = (direction: "down" | "up", reorder: boolean) => {
    const links = direction === "down" ? parents : children;
    const targets = direction === "down" ? rows : [...rows].reverse();
    for (const row of targets) {
      if (reorder && direction === "down") row.forEach(orient);
      const wanted = row.map((block) => ({ block, x: desiredX(block, links) }));
      if (reorder) {
        const middle = ({ block, x }: { block: Block; x: number }) =>
          x + widthOf(block) / 2;
        wanted.sort((a, b) => middle(a) - middle(b));
        row.splice(0, row.length, ...wanted.map(({ block }) => block));
      }
      placeRow(
        row,
        wanted.map(({ x }) => x),
      );
    }
  };

  const countCrossings = () => {
    const edges = parentLines.map(({ fromId, toId }) => ({
      band: `${generations.get(fromId)}-${generations.get(toId)}`,
      from: center(fromId),
      to: center(toId),
    }));
    let count = 0;
    edges.forEach((a, i) => {
      for (let j = i + 1; j < edges.length; j++) {
        const b = edges[j];
        if (a.band === b.band && (a.from - b.from) * (a.to - b.to) < 0) count++;
      }
    });
    return count;
  };
  const snapshot = () => ({
    crossings: countCrossings(),
    rows: rows.map((row) =>
      row.map((block) => ({ block, members: [...block.members], x: block.x })),
    ),
  });

  for (const row of rows) {
    placeRow(
      row,
      row.map(() => 0),
    );
  }
  let best = snapshot();
  for (let i = 0; i < ORDER_SWEEPS && best.crossings > 0; i++) {
    for (const direction of ["down", "up"] as const) {
      sweep(direction, true);
      const current = snapshot();
      if (current.crossings < best.crossings) best = current;
    }
  }
  best.rows.forEach((row, i) => {
    rows[i] = row.map(({ block, members, x }) =>
      Object.assign(block, { members, x }),
    );
  });

  for (let i = 0; i < ALIGN_SWEEPS; i++) {
    sweep("down", false);
    sweep("up", false);
  }

  const minX = Math.min(...blocks.map((block) => block.x));
  return {
    rows: rows.map((row) => row.flatMap((block) => block.members)),
    centerX: new Map(ids.map((id) => [id, center(id) - minX])),
  };
}
