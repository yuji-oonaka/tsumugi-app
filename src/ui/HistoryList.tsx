import type { Step } from "../state/familyStore";

interface HistoryListProps {
  /** 元に戻せる操作。最後が直近 */
  history: readonly Step[];
  onUndo: () => void;
}

function formatTime(at: number): string {
  const date = new Date(at);
  const time = date.toLocaleTimeString("ja-JP", {
    hour: "numeric",
    minute: "2-digit",
  });
  // 日をまたいで開いたままのときだけ、日付も付ける
  return date.toDateString() === new Date().toDateString()
    ? time
    : `${date.getMonth() + 1}月${date.getDate()}日 ${time}`;
}

/** 元に戻せる操作の一覧。戻せるのは直近の1件だけ */
export function HistoryList({ history, onUndo }: HistoryListProps) {
  return (
    <>
      <p className="hint">
        新しいものから1つずつ元に戻せます。アプリを閉じると、この履歴は消えます。それより前の状態には、「家系図ファイルを開く」で控えを選ぶと戻せます。
      </p>
      {history.length === 0 && (
        <p role="status">元に戻せる操作はまだありません。</p>
      )}
      <ol className="edit-list">
        {history
          .map((step, index) => (
            <li key={index}>
              <div>
                {step.label}
                <small>{formatTime(step.at)}</small>
              </div>
              {index === history.length - 1 && (
                <button
                  type="button"
                  aria-label={`${step.label}を元に戻す`}
                  onClick={onUndo}
                >
                  元に戻す
                </button>
              )}
            </li>
          ))
          .reverse()}
      </ol>
    </>
  );
}
