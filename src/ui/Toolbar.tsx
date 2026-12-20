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
  onModeChange: (mode: ViewMode) => void;
  onTopChange: (id: string) => void;
  onCloseSample: () => void;
  onUnlock: () => void;
  onLock: () => void;
  onChangePassword: () => void;
  onImport: () => void;
}

export function Toolbar(props: ToolbarProps) {
  const { people, mode, topId, isSample, locked } = props;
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
          <button type="button" disabled>
            人物を追加
          </button>
          <button type="button" disabled>
            関係を追加
          </button>
          <button type="button" disabled>
            書き出し
          </button>
          <span>点線のボタンは準備中です</span>
        </div>
      )}
    </header>
  );
}
