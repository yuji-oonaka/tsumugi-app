import type { Person } from "../domain/types";
import type { ViewMode } from "../domain/viewScope";
import { ViewControls } from "./ViewControls";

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
  onNewFamily: () => void;
  onImport: () => void;
  onExport: () => void;
  onExportHtml: () => void;
  onAddPerson: () => void;
  onUndo: () => void;
}

export function Toolbar(props: ToolbarProps) {
  const { people, mode, topId, isSample, locked, undoLabel } = props;
  return (
    <header className="toolbar">
      <h1>つむぎ</h1>

      {people.length > 0 && (
        <ViewControls
          people={people}
          mode={mode}
          topId={topId}
          onModeChange={props.onModeChange}
          onTopChange={props.onTopChange}
        />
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
          <button
            type="button"
            // サンプルの裏にある、見えていない家系図を空にしないようにする
            disabled={isSample || people.length === 0}
            onClick={props.onNewFamily}
          >
            新規作成
          </button>
          <button type="button" onClick={props.onImport}>
            家系図ファイルを開く
          </button>
          <button type="button" disabled={isSample} onClick={props.onAddPerson}>
            人物を追加
          </button>
          <button
            type="button"
            disabled={isSample || people.length === 0}
            onClick={props.onExport}
          >
            バックアップを保存
          </button>
          <button
            type="button"
            disabled={isSample || people.length === 0}
            onClick={props.onExportHtml}
          >
            閲覧専用HTMLを書き出す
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
