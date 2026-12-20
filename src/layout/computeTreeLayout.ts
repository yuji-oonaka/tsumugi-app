import { isParentLine } from "../domain/parentGraph";
import type { FamilyData, Relation, RelationType } from "../domain/types";
import { computeGenerations } from "./generations";
import { placeRows } from "./placeRows";
import { resolveConnections } from "./resolveConnections";

export const CARD_WIDTH = 112;
export const CARD_HEIGHT = 148;

const MEMBER_GAP = 44;
const BLOCK_GAP = 36;
const PADDING = 48;
/** カードと横線の間に空ける高さ */
const BAND_MARGIN = 34;
/** 段の間で、別の家族の横線どうしを離す間隔 */
const LANE_GAP = 14;
/** 同じカードから出る、別の家族の縦線どうしを離す間隔 */
const PORT_GAP = 16;

export interface TreeNode {
  id: string;
  /** カード左上の座標 */
  x: number;
  y: number;
  generation: number;
}

export interface TreeConnector {
  key: string;
  type: RelationType;
  /** この線で結ぶ2人の組。親子では [親, 子] */
  pairs: [string, string][];
  /** SVGのpath。1本の中で線が重ならないため、破線も崩れない */
  path: string;
}

export interface TreeLayout {
  nodes: TreeNode[];
  connectors: TreeConnector[];
  width: number;
  height: number;
}

/** 同じ親（の組）を持ち、線種も同じ子をまとめたもの */
interface Family {
  type: RelationType;
  parents: string[];
  children: string[];
}

function groupFamilies(parentLines: readonly Relation[]): Family[] {
  const byChild = new Map<string, Family>();
  for (const { type, fromId, toId } of parentLines) {
    const key = JSON.stringify([type, toId]);
    const entry = byChild.get(key);
    if (entry) entry.parents.push(fromId);
    else byChild.set(key, { type, parents: [fromId], children: [toId] });
  }
  const families = new Map<string, Family>();
  for (const family of byChild.values()) {
    const key = JSON.stringify([family.type, ...[...family.parents].sort()]);
    const existing = families.get(key);
    if (existing) existing.children.push(...family.children);
    else families.set(key, family);
  }
  return [...families.values()];
}

/** 表示対象の人物の配置と、関係線の座標を計算する */
export function computeTreeLayout(data: FamilyData): TreeLayout {
  const ids = data.people.map((p) => p.id);
  if (ids.length === 0) {
    return { nodes: [], connectors: [], width: 0, height: 0 };
  }

  const connections = resolveConnections(data);
  const generations = computeGenerations(ids, connections);
  const { rows, centerX } = placeRows(ids, generations, connections, {
    cardWidth: CARD_WIDTH,
    memberGap: MEMBER_GAP,
    blockGap: BLOCK_GAP,
  });
  const cx = (id: string) => centerX.get(id)! + PADDING;
  const families = groupFamilies(connections.filter(isParentLine));

  /** 1枚のカードに複数の家族の線がつくとき、つく位置を左右にずらす */
  const assignPorts = (
    side: "parents" | "children",
    opposite: "parents" | "children",
  ) => {
    const oppositeX = (family: Family) =>
      family[opposite].reduce((sum, id) => sum + cx(id), 0) /
      family[opposite].length;
    const ports = new Map(
      families.map((family) => [family, new Map<string, number>()]),
    );
    for (const id of ids) {
      const own = families
        .filter((family) => family[side].includes(id))
        .sort((a, b) => oppositeX(a) - oppositeX(b));
      own.forEach((family, i) => {
        const shift = (i - (own.length - 1) / 2) * PORT_GAP;
        ports.get(family)!.set(id, cx(id) + shift);
      });
    }
    return ports;
  };
  const parentPorts = assignPorts("parents", "children");
  const childPorts = assignPorts("children", "parents");

  // 横の範囲が重なる家族には、別の高さの横線を割り当てる
  const laneEnds = rows.map((): number[] => []);
  const routes = families
    .map((family) => {
      const from = parentPorts.get(family)!;
      const to = childPorts.get(family)!;
      const xs = [...from.values(), ...to.values()];
      return {
        family,
        from,
        to,
        row: Math.max(...family.parents.map((id) => generations.get(id)!)),
        start: Math.min(...xs),
        end: Math.max(...xs),
      };
    })
    .sort((a, b) => a.start - b.start)
    .map((route) => {
      const ends = laneEnds[route.row];
      const free = ends.findIndex((end) => end + PORT_GAP <= route.start);
      const lane = free < 0 ? ends.length : free;
      ends[lane] = route.end;
      return { ...route, lane };
    });

  const rowY: number[] = [];
  let nextY = PADDING;
  for (const ends of laneEnds) {
    rowY.push(nextY);
    const laneSpace = Math.max(0, ends.length - 1) * LANE_GAP;
    nextY += CARD_HEIGHT + BAND_MARGIN * 2 + laneSpace;
  }
  const top = (id: string) => rowY[generations.get(id)!];

  const familyConnectors = routes.map(
    ({ family, from, to, row, start, end, lane }): TreeConnector => {
      const laneY = rowY[row] + CARD_HEIGHT + BAND_MARGIN + lane * LANE_GAP;
      const { type, parents, children } = family;
      return {
        key: JSON.stringify([type, ...parents, children[0]]),
        type,
        pairs: parents.flatMap((parent) =>
          children.map((child): [string, string] => [parent, child]),
        ),
        path: [
          ...parents.map(
            (id) => `M${from.get(id)} ${top(id) + CARD_HEIGHT}V${laneY}`,
          ),
          ...(start < end ? [`M${start} ${laneY}H${end}`] : []),
          ...children.map((id) => `M${to.get(id)} ${laneY}V${top(id)}`),
        ].join(""),
      };
    },
  );

  const partnerConnectors = connections
    .filter((c) => !isParentLine(c))
    .map(({ id, type, fromId, toId }): TreeConnector => {
      const sameRow = generations.get(fromId) === generations.get(toId);
      const position = sameRow ? cx : top;
      const [a, b] =
        position(fromId) <= position(toId) ? [fromId, toId] : [toId, fromId];
      const row = rows[generations.get(a)!];
      const [ax, bx] = [cx(a), cx(b)];
      let path: string;
      if (!sameRow) {
        path = `M${ax} ${top(a) + CARD_HEIGHT}L${bx} ${top(b)}`;
      } else if (row.indexOf(b) - row.indexOf(a) === 1) {
        const middle = top(a) + CARD_HEIGHT / 2;
        path = `M${ax + CARD_WIDTH / 2} ${middle}H${bx - CARD_WIDTH / 2}`;
      } else {
        // 間に別のカードがあるため、上を回り込む
        const peak = top(a) - BAND_MARGIN;
        path = `M${ax} ${top(a)}C${ax} ${peak} ${bx} ${peak} ${bx} ${top(b)}`;
      }
      return { key: id, type, pairs: [[fromId, toId]], path };
    });

  return {
    nodes: ids.map((id) => ({
      id,
      x: cx(id) - CARD_WIDTH / 2,
      y: top(id),
      generation: generations.get(id)!,
    })),
    connectors: [...familyConnectors, ...partnerConnectors],
    width: Math.max(...ids.map(cx)) + CARD_WIDTH / 2 + PADDING,
    height: rowY[rowY.length - 1] + CARD_HEIGHT + PADDING,
  };
}
