export interface ChipGroup {
  label: string;
  items: { id: string; name: string; note?: string }[];
}

interface RelativeChipsProps {
  groups: ChipGroup[];
  onSelect: (id: string) => void;
}

/** 押した人を中心にする、小さなボタンの並び。該当者のいない組は表示しない */
export function RelativeChips({ groups, onSelect }: RelativeChipsProps) {
  const shown = groups.filter((group) => group.items.length > 0);
  if (shown.length === 0) return null;
  return (
    <nav
      className="chips"
      aria-label={`${shown.map((g) => g.label).join("・")}へ中心を移す`}
    >
      {shown.map(({ label, items }) => (
        <div key={label} className="chip-group">
          <span className="chip-label">{label}</span>
          <ul>
            {items.map(({ id, name, note }) => (
              <li key={id}>
                <button
                  type="button"
                  title={`${name}を中心にする`}
                  onClick={() => onSelect(id)}
                >
                  {name}
                  {note && <small>{note}</small>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </nav>
  );
}
