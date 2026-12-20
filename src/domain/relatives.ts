import type { Relation } from "./types";

export interface ParentLink {
  id: string;
  /** 養親子としてのみ登録されている */
  adopted: boolean;
}

export interface Relatives {
  parents: ParentLink[];
  children: ParentLink[];
  spouses: string[];
  /** 共通の親から導いた兄弟姉妹と、直接登録された兄弟姉妹 */
  siblings: string[];
}

/** self が toId なら id の親、fromId なら id の子を返す */
export function parentLinks(
  relations: readonly Relation[],
  id: string,
  self: "fromId" | "toId",
): ParentLink[] {
  const other = self === "fromId" ? "toId" : "fromId";
  const adoptedById = new Map<string, boolean>();
  for (const relation of relations) {
    if (relation[self] !== id) continue;
    // 実親子と養親子が重なる場合は実親子を優先する
    if (relation.type === "parent_child") {
      adoptedById.set(relation[other], false);
    } else if (relation.type === "adopt" && !adoptedById.has(relation[other])) {
      adoptedById.set(relation[other], true);
    }
  }
  return [...adoptedById].map(([otherId, adopted]) => ({
    id: otherId,
    adopted,
  }));
}

function directPartners(
  relations: readonly Relation[],
  id: string,
  type: "spouse" | "sibling",
): string[] {
  return relations
    .filter((r) => r.type === type && (r.fromId === id || r.toId === id))
    .map((r) => (r.fromId === id ? r.toId : r.fromId));
}

export function getRelatives(
  relations: readonly Relation[],
  id: string,
): Relatives {
  const parents = parentLinks(relations, id, "toId");
  const siblings = new Set([
    ...parents.flatMap((parent) =>
      parentLinks(relations, parent.id, "fromId").map((child) => child.id),
    ),
    ...directPartners(relations, id, "sibling"),
  ]);
  siblings.delete(id);
  return {
    parents,
    children: parentLinks(relations, id, "fromId"),
    spouses: [...new Set(directPartners(relations, id, "spouse"))],
    siblings: [...siblings],
  };
}
