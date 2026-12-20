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

interface ToolbarProps {
  people: Person[];
  mode: ViewMode;
  topId: string;
  isSample: boolean;
  locked: boolean;
  /** 人物の入力欄を開いている */
  formOpen: boolean;
  undoLabel: string | null;
  message: string;
  onModeChange: (mode: ViewMode) => void;
  onTopChange: (id: string) => void;
  onCloseSample: () => void;
  onUnlock: () => void;
  onLock: () => void;
  onChangePassword: () => void;
  onImport: () => void;
  onExport: () => void;
  onAddPerson: () => void;
  onUndo: () => void;
}

export function Toolbar(props: ToolbarProps) {
  const { people, mode, topId, isSample, locked, undoLabel } = props;
  return (
    <header className="toolbar">
      <h1>つむぎ</h1>

      {people.length > 0 && (
        <div className="view-controls">
          <div className="segmented" role="group" aria-label="表示範囲">
            {MODES.map(({ value, label, hint }) => (
              <button
                key={value}
                type="button"
                title={hint}
                aria-pressed={mode === value}
                onClick={() => props.onModeChange(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="top-select">
            基準の人
            <select
              value={topId}
              onChange={(e) => props.onTopChange(e.target.value)}
            >
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {displayName(person)}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      <div className="lock-controls">
        {locked ? (
          <>
            <span className="lock-state">閲覧のみ</span>
            <button type="button" className="primary" onClick={props.onUnlock}>
              ロックを解除
            </button>
          </>
        ) : (
          <>
            <span className="lock-state unlocked">編集できます</span>
            <button type="button" onClick={props.onChangePassword}>
              パスワード変更
            </button>
            <button type="button" className="primary" onClick={props.onLock}>
              ロックする
            </button>
          </>
        )}
      </div>

      {isSample && (
        <div className="sub-bar">
          <span>架空のサンプルを表示中です。保存はされません。</span>
          <button type="button" onClick={props.onCloseSample}>
            サンプルを閉じる
          </button>
        </div>
      )}
      {!locked && (
        <div className="sub-bar">
          <button type="button" onClick={props.onImport}>
            JSONを読み込む
          </button>
          <button
            type="button"
            disabled={isSample}
            onClick={props.onAddPerson}
          >
            人物を追加
          </button>
          <button
            type="button"
            disabled={isSample || people.length === 0}
            onClick={props.onExport}
          >
            JSONを書き出す
          </button>
          <button
            type="button"
            // 入力中に元に戻すと、編集中の人が消えることがある
            disabled={isSample || props.formOpen || undoLabel === null}
            title={undoLabel ? `${undoLabel}を元に戻す（Ctrl+Z）` : undefined}
            onClick={props.onUndo}
          >
            元に戻す
          </button>
          <span role="status">{!isSample && props.message}</span>
        </div>
      )}
    </header>
  );
}
