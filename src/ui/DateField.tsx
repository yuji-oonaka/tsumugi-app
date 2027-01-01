import { useRef, useState } from "react";
import {
  CALENDARS,
  changeCalendar,
  convertWareki,
  EMPTY_DRAFT,
  enterPart,
  exampleYear,
  openDraft,
  parseWareki,
  readDraft,
  type Calendar,
  type DateDraft,
  type DatePart,
} from "../domain/dateDraft";

interface DateFieldProps {
  label: string;
  /** 保存できないときに移す欄のID。ふだんは年、間違いがあればその欄に付ける */
  yearId: string;
  /** 開いたときの値。その後の入力は、この部品が持つ */
  initial: string;
  freeHint: string;
  /** error は、このままでは保存できない理由 */
  onChange: (value: string, error: string | null) => void;
}

const PARTS: { part: DatePart; unit: string; next?: DatePart }[] = [
  { part: "year", unit: "年", next: "month" },
  { part: "month", unit: "月", next: "day" },
  { part: "day", unit: "日" },
];

/** 生年月日・没年月日の入力。年月日の数字と自由入力を切り替えられる */
export function DateField({
  label,
  yearId,
  initial,
  freeHint,
  onChange,
}: DateFieldProps) {
  const [opened] = useState(() => openDraft(initial));
  const [draft, setDraft] = useState<DateDraft>(opened ?? EMPTY_DRAFT);
  const [free, setFree] = useState(opened === null);
  const [text, setText] = useState(opened === null ? initial : "");
  /** 入力の途中では、まだ間違いとして知らせない */
  const [visited, setVisited] = useState(false);
  const [confirming, setConfirming] = useState(false);
  /** 変換を確定する前の文字。途中で書き換えると入力が壊れるため、そのまま見せる */
  const [composing, setComposing] = useState<{
    part: DatePart;
    text: string;
  } | null>(null);
  const inputs = useRef<Partial<Record<DatePart, HTMLInputElement | null>>>({});

  /** 開いたときと同じ日付なら、元の書き方のまま返す */
  const savedValue = (value: string) =>
    opened && readDraft(opened).value === value ? initial : value;
  const result = readDraft(draft);
  const converted = free ? convertWareki(text) : null;

  const changeDraft = (next: DateDraft) => {
    setDraft(next);
    const { value, error } = readDraft(next);
    onChange(error ? value : savedValue(value), error ?? null);
  };
  /** 入力を反映する。次の欄へ移ってよければ true */
  const enter = (part: DatePart, input: HTMLInputElement) => {
    const atEnd = input.selectionStart === input.value.length;
    const entered = enterPart(draft, part, input.value);
    if (entered.draft === draft) {
      // 区切りだけが入力されたときは、表示が元の数字に戻ってから選び直す
      setTimeout(() => moveTo(part));
      return false;
    }
    changeDraft(entered.draft);
    return atEnd && entered.advance;
  };
  /** 移った先に入力があれば、そのまま打ち直せるように選んでおく */
  const moveTo = (part: DatePart | undefined) => {
    const input = part && inputs.current[part];
    input?.focus();
    input?.select();
  };
  const changeText = (next: string) => {
    setText(next);
    setConfirming(false);
    onChange(next, null);
  };
  const toFree = () => {
    setFree(true);
    changeText(result.error ? result.value : savedValue(result.value));
  };
  const toSelect = (next: DateDraft) => {
    setFree(false);
    setConfirming(false);
    setVisited(false);
    changeDraft(next);
  };
  const leaveFree = () => {
    const next = openDraft(text) ?? parseWareki(text);
    if (next) toSelect(next);
    else setConfirming(true);
  };

  if (free) {
    return (
      <fieldset className="date-field full">
        <legend>{label}</legend>
        <div className="date-row">
          <input
            className="date-text"
            aria-label={`${label}（自由に書く）`}
            value={text}
            placeholder={freeHint}
            onChange={(e) => changeText(e.target.value)}
            autoComplete="off"
          />
          <button type="button" className="link" onClick={leaveFree}>
            年月日で入力
          </button>
        </div>
        {converted && !confirming && (
          <p className="suggestion">
            <button
              type="button"
              onClick={() => toSelect(openDraft(converted) ?? EMPTY_DRAFT)}
            >
              {converted} にする
            </button>
            <span className="hint">
              西暦にすると、兄・弟などの続柄の判定にも使えます。
            </span>
          </p>
        )}
        {confirming && (
          <div className="caution" role="alert">
            <p>
              「{text}
              」は、年月日の数字に直せません。切り替えると、この内容は消えます。
            </p>
            <div className="dialog-actions">
              <button type="button" onClick={() => setConfirming(false)}>
                このまま自由に書く
              </button>
              <button type="button" onClick={() => toSelect(EMPTY_DRAFT)}>
                消して切り替える
              </button>
            </div>
          </div>
        )}
      </fieldset>
    );
  }

  const showsError = visited && result.error !== undefined;
  return (
    <fieldset
      className="date-field full"
      onBlur={(e) => {
        // 年から月へ移っただけなら、まだ入力の途中とみなす
        if (!e.currentTarget.contains(e.relatedTarget)) setVisited(true);
      }}
    >
      <legend>{label}</legend>
      <div className="date-row">
        <select
          aria-label={`${label}の西暦・元号`}
          value={draft.calendar}
          onChange={(e) =>
            changeDraft(changeCalendar(draft, e.target.value as Calendar))
          }
        >
          {CALENDARS.map((calendar) => (
            <option key={calendar}>{calendar}</option>
          ))}
        </select>
        {PARTS.map(({ part, unit, next }) => (
          <label key={part}>
            <input
              ref={(input) => {
                inputs.current[part] = input;
              }}
              id={part === (result.errorPart ?? "year") ? yearId : undefined}
              className={part === "year" ? "date-year" : "date-part"}
              aria-label={`${label}の${unit}`}
              aria-invalid={
                (showsError && part === result.errorPart) || undefined
              }
              inputMode="numeric"
              placeholder={`例: ${part === "year" ? exampleYear(draft.calendar) : part === "month" ? "4" : "15"}`}
              value={composing?.part === part ? composing.text : draft[part]}
              onChange={(e) => {
                const native = e.nativeEvent as InputEvent;
                if (native.isComposing) {
                  setComposing({ part, text: e.target.value });
                  return;
                }
                const complete = enter(part, e.target);
                // 消したときに、勝手に次へ移らないようにする
                if (complete && native.inputType?.startsWith("insert")) {
                  moveTo(next);
                }
              }}
              onCompositionEnd={(e) => {
                setComposing(null);
                // 変換の確定が終わってから移る
                if (enter(part, e.currentTarget)) {
                  setTimeout(() => moveTo(next));
                }
              }}
              autoComplete="off"
            />
            {unit}
          </label>
        ))}
        <button type="button" className="link" onClick={toFree}>
          自由に書く
        </button>
      </div>
      {showsError ? (
        <p className="error" role="alert">
          {result.error}
        </p>
      ) : (
        <p className="hint" role="status">
          {result.preview ?? "わかるところまでで構いません。月日は空でも保存できます。"}
        </p>
      )}
      {result.notice && (
        <p className="caution" role="status">
          {result.notice}
        </p>
      )}
    </fieldset>
  );
}
