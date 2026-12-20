import type { RelativeRole } from "../domain/editRelations";
import type { RelationType } from "../domain/types";

export const RELATION_TYPE_LABELS: Record<RelationType, string> = {
  parent_child: "実親子",
  adopt: "養親子",
  spouse: "配偶",
  sibling: "兄弟姉妹",
};

export const RELATIVE_ROLE_LABELS: Record<RelativeRole, string> = {
  parent: "親",
  child: "子",
  spouse: "配偶者",
  sibling: "兄弟姉妹",
};
