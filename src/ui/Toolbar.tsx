import type { Person } from "../domain/types";
import type { ViewMode } from "../domain/viewScope";
import { ViewControls } from "./ViewControls";

interface ToolbarProps {
  people: Person[];
  mode: ViewMode;
  topId: string;
  isSample: boolean;
  locked: boolean;
  undoLabel: string | null;
  redoLabel: string | null;
  /** 編集一覧を開いている */
  listOpen: boolean;
  message: string;
  onModeChange: (mode: ViewMode) => void;
  onTopChange: (id: string) => void;
  onCloseSample: () => void;
  onUnlock: () => void;
  onLock: () => void;
  onChangePassword: () => void;
  onNewFamily: () => void;
  onImport: () => void;
  onExport: (kind: "json" | "csv") => void;
  onExportHtml: () => void;
  onAddPerson: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onToggleList: () => void;
  onShowLicenses: () => void;
}

export function Toolbar(props: ToolbarProps) {
  const { people, mode, topId, isSample, locked, undoLabel, redoLabel } = props;
  const message = isSample ? "" : props.message;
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

      <button
        type="button"
        aria-expanded={props.listOpen}
        onClick={props.onToggleList}
      >
        編集一覧
      </button>

      <div className="lock-controls">
        <button type="button" className="link" onClick={props.onShowLicenses}>
          ライセンス
        </button>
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
            <button type="button" onClick={props.onLock}>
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
        <div className="edit-bar">
          <div className="tool-group" role="group" aria-label="編集">
            <button
              type="button"
              className="primary"
              disabled={isSample}
              onClick={props.onAddPerson}
            >
              人物を追加
            </button>
            <button
              type="button"
              disabled={isSample || undoLabel === null}
              title={undoLabel ? `${undoLabel}を元に戻す（Ctrl+Z）` : undefined}
              onClick={props.onUndo}
            >
              元に戻す
            </button>
            <button
              type="button"
              disabled={isSample || redoLabel === null}
              title={redoLabel ? `${redoLabel}をやり直す（Ctrl+Y）` : undefined}
              onClick={props.onRedo}
            >
              やり直す
            </button>
          </div>
          <div className="tool-group" role="group" aria-label="保存・書き出し">
            <button
              type="button"
              disabled={isSample || people.length === 0}
              onClick={() => props.onExport("json")}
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
              disabled={isSample || people.length === 0}
              onClick={() => props.onExport("csv")}
            >
              CSVを書き出す
            </button>
          </div>
          <span className="save-message" role="status" title={message}>
            {message}
          </span>
          <div
            className="tool-group quiet"
            role="group"
            aria-label="ファイル操作"
          >
            <button type="button" onClick={props.onImport}>
              家系図ファイルを開く
            </button>
            <button
              type="button"
              // サンプルの裏にある、見えていない家系図を空にしないようにする
              disabled={isSample || people.length === 0}
              onClick={props.onNewFamily}
            >
              新規作成
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
