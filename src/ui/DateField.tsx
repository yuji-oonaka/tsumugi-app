import { useState } from "react";
import {
  CALENDARS,
  changeCalendar,
  convertWareki,
  EMPTY_DRAFT,
  openDraft,
  parseWareki,
  readDraft,
  type Calendar,
  type DateDraft,
} from "../domain/dateDraft";

interface DateFieldProps {
  label: string;
  /** 年の欄のID。保存できないときに、ここへ移す */
  yearId: string;
  /** 開いたときの値。その後の入力は、この部品が持つ */
  initial: string;
  freeHint: string;
  /** error は、このままでは保存できない理由 */
  onChange: (value: string, error: string | null) => void;
}

const numbers = (count: number) =>
  Array.from({ length: count }, (_, i) => String(i + 1));

/** 生年月日・没年月日の入力。選択式と自由入力を切り替えられる */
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
            年月日を選ぶ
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
              」は、年月日の選択に直せません。切り替えると、この内容は消えます。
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
    <fieldset className="date-field full" onBlur={() => setVisited(true)}>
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
        <label>
          <input
            id={yearId}
            className="date-year"
            aria-label={`${label}の年`}
            aria-invalid={showsError || undefined}
            value={draft.year}
            onChange={(e) =>
              changeDraft({
                ...draft,
                year: e.target.value,
                westernYear: undefined,
              })
            }
            autoComplete="off"
          />
          年
        </label>
        <label>
          <select
            aria-label={`${label}の月`}
            value={draft.month}
            onChange={(e) =>
              changeDraft({
                ...draft,
                month: e.target.value,
                day: e.target.value ? draft.day : "",
              })
            }
          >
            <option value="">--</option>
            {numbers(12).map((month) => (
              <option key={month}>{month}</option>
            ))}
          </select>
          月
        </label>
        <label>
          <select
            aria-label={`${label}の日`}
            value={draft.day}
            disabled={!draft.month}
            onChange={(e) => changeDraft({ ...draft, day: e.target.value })}
          >
            <option value="">--</option>
            {numbers(31).map((day) => (
              <option key={day}>{day}</option>
            ))}
          </select>
          日
        </label>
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
