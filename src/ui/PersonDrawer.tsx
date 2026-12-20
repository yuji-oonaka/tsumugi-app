import { displayName } from "./displayName";
import { PersonDetail, type PersonDetailProps } from "./PersonDetail";
import { usePanelEscape } from "./usePanelEscape";

interface PersonDrawerProps extends Omit<PersonDetailProps, "editActions"> {
  onClose: () => void;
}

/** 閲覧専用HTMLの、詳細だけのパネル */
export function PersonDrawer({ onClose, ...detail }: PersonDrawerProps) {
  usePanelEscape(onClose);
  return (
    <aside
      className="drawer"
      aria-label={`${displayName(detail.person)}の詳細`}
    >
      <button type="button" className="drawer-close" onClick={onClose}>
        閉じる
      </button>
      <PersonDetail {...detail} />
    </aside>
  );
}
