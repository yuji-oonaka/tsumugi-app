import type { Person } from "../domain/types";
import type { ViewMode } from "../domain/viewScope";
import { displayName } from "./displayName";

const MODES: { value: ViewMode; label: string; hint: string }[] = [
  { value: "all", label: "全体", hint: "登録されている全員" },
  { value: "focus", label: "フォーカス", hint: "基準の人とその配偶者・子" },
  {
    value: "ancestors",
    label: "上へさかのぼる",
    hint: "基準の人とその先祖",
  },
];

interface ViewControlsProps {
  /** 基準として選べる人 */
  people: Person[];
  mode: ViewMode;
  topId: string;
  onModeChange: (mode: ViewMode) => void;
  onTopChange: (id: string) => void;
}

/** 表示範囲と基準の人を選ぶ。アプリと閲覧専用HTMLで共用する */
export function ViewControls({
  people,
  mode,
  topId,
  onModeChange,
  onTopChange,
}: ViewControlsProps) {
  return (
    <div className="view-controls">
      <div className="segmented" role="group" aria-label="表示範囲">
        {MODES.map(({ value, label, hint }) => (
          <button
            key={value}
            type="button"
            title={hint}
            aria-pressed={mode === value}
            onClick={() => onModeChange(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="top-select">
        基準の人
        <select value={topId} onChange={(e) => onTopChange(e.target.value)}>
          {people.map((person) => (
            <option key={person.id} value={person.id}>
              {displayName(person)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
