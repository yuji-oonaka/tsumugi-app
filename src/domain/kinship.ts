import { compareBirth } from "./birthOrder";
import { getRelatives, parentLinks } from "./relatives";
import type { FamilyData, Gender, Relation } from "./types";

export type KinshipKind =
  "self" | "spouse" | "ancestor" | "descendant" | "sibling";

export interface Kinship {
  kind: KinshipKind;
  /** 本人から見た続柄（例: 父、娘、祖母） */
  label: string;
}

/** 男性・女性・性別がわからないときの呼び方 */
type Names = readonly [male: string, female: string, neutral: string];

const PARENT: Names = ["父", "母", "親"];
const ADOPTIVE_PARENT: Names = ["養父", "養母", "養親"];
const CHILD: Names = ["息子", "娘", "子"];
const SPOUSE: Names = ["夫", "妻", "配偶者"];
const OLDER_SIBLING: Names = ["兄", "姉", "兄弟姉妹"];
const YOUNGER_SIBLING: Names = ["弟", "妹", "兄弟姉妹"];
const SIBLING: Names = ["兄弟", "姉妹", "兄弟姉妹"];
const same = (name: string): Names => [name, name, name];

/** 1世代離れるごとの呼び方。これより遠い人は「先祖」「子孫」とする */
const ANCESTORS = [
  PARENT,
  ["祖父", "祖母", "祖父母"],
  ["曽祖父", "曽祖母", "曽祖父母"],
] as const satisfies Names[];
const DESCENDANTS = [CHILD, same("孫"), same("ひ孫")];

function pickName([male, female, neutral]: Names, gender: Gender | undefined) {
  if (gender === "男性") return male;
  if (gender === "女性") return female;
  return neutral;
}

interface LineMember {
  /** 本人から何世代離れているか。複数の経路があれば近いほう */
  distance: number;
  /** 養親子としてのみ、直接つながっている */
  adopted: boolean;
}

/** 親子ラインを一方向にたどって届く全員（本人は含めない） */
function traceLine(
  relations: readonly Relation[],
  topId: string,
  self: "fromId" | "toId",
): Map<string, LineMember> {
  const line = new Map<string, LineMember>([
    [topId, { distance: 0, adopted: false }],
  ]);
  // Map は走査中に追加した要素もたどるため、近い世代から順に調べられる
  for (const [id, { distance }] of line) {
    for (const next of parentLinks(relations, id, self)) {
      if (line.has(next.id)) continue;
      line.set(next.id, {
        distance: distance + 1,
        adopted: distance === 0 && next.adopted,
      });
    }
  }
  line.delete(topId);
  return line;
}

/**
 * 本人（中心の人）から見た続柄を、人物IDごとに求める。
 * 対象は配偶者・兄弟姉妹・直系の先祖と子孫（養親子を含む）だけで、
 * おじ・おばや、先祖・子孫の配偶者などは含めない。
 * 渡されたデータにある性別と生年月日だけで判断し、わからなければ中立の呼び方にする。
 */
export function getKinships(
  { people, relations }: FamilyData,
  topId: string,
): Map<string, Kinship> {
  const result = new Map<string, Kinship>();
  const personById = new Map(people.map((p) => [p.id, p]));
  const top = personById.get(topId);
  if (!top) return result;

  const assign = (id: string, kind: KinshipKind, names: Names) =>
    result.set(id, {
      kind,
      label: pickName(names, personById.get(id)?.gender),
    });

  // 複数に当てはまる場合は後のものが残る。線と同じく、親子・配偶・兄弟姉妹の順に優先する
  const { siblings, spouses } = getRelatives(relations, topId);
  for (const id of siblings) {
    const order = compareBirth(personById.get(id)?.birth ?? "", top.birth);
    const names =
      order === null ? SIBLING : order < 0 ? OLDER_SIBLING : YOUNGER_SIBLING;
    assign(id, "sibling", names);
  }
  for (const id of spouses) assign(id, "spouse", SPOUSE);
  for (const [id, member] of traceLine(relations, topId, "fromId")) {
    const names = DESCENDANTS[member.distance - 1] ?? same("子孫");
    assign(id, "descendant", member.adopted ? same("養子") : names);
  }
  for (const [id, member] of traceLine(relations, topId, "toId")) {
    const names = ANCESTORS[member.distance - 1] ?? same("先祖");
    assign(id, "ancestor", member.adopted ? ADOPTIVE_PARENT : names);
  }
  assign(topId, "self", same("本人"));
  return result;
}
