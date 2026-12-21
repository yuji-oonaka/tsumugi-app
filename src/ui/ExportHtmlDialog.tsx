import { useState } from "react";
import { findDeathHints } from "../domain/deathHints";
import { collectLine } from "../domain/parentGraph";
import {
  buildPublicFamily,
  findGuessableMaidenNames,
  findHiddenNames,
  PUBLIC_FIELDS,
  type PersonChoice,
  type PublicField,
  type PublishSettings,
  type Visibility,
} from "../domain/publicFamily";
import type { FamilyData, Person } from "../domain/types";
import { selectVisible } from "../domain/viewScope";
import { displayName } from "./displayName";
import { Modal } from "./Modal";
import { PERSON_FIELDS } from "./personFields";
import { hasPhoto } from "./Portrait";

const VISIBILITY_LABELS: Record<Visibility, string> = {
  include: "含める",
  mask: "名前を伏せる",
  exclude: "含めない",
};

const FIELD_LABELS = {
  ...Object.fromEntries(PERSON_FIELDS.map(({ key, label }) => [key, label])),
  relationNote: "関係のメモ",
} as Record<PublicField, string>;

interface ExportHtmlDialogProps {
  data: FamilyData;
  /** 今の画面で中心になっている人 */
  currentTopId: string;
  /** 前回の選択。初めてなら null */
  saved: PublishSettings | null;
  /** 書き出した場所を返す。取り消したら null。失敗したら例外を投げる */
  onExport: (publish: PublishSettings) => Promise<string | null>;
  onClose: () => void;
}

export function ExportHtmlDialog({
  data,
  currentTopId,
  saved,
  onExport,
  onClose,
}: ExportHtmlDialogProps) {
  const savedChoices = new Map(saved?.people.map((c) => [c.id, c]));
  const [choices, setChoices] = useState<PersonChoice[]>(() =>
    data.people.map(
      ({ id }) =>
        savedChoices.get(id) ?? { id, visibility: "exclude", photo: false },
    ),
  );
  const [fields, setFields] = useState<PublicField[]>(saved?.fields ?? ["era"]);
  const [chosenTopId, setChosenTopId] = useState(saved?.topId || currentTopId);
  const [step, setStep] = useState<"select" | "confirm">("select");
  const [exporting, setExporting] = useState(false);
  const [savedPath, setSavedPath] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const choiceById = new Map(choices.map((choice) => [choice.id, choice]));
  const included = data.people.filter(
    (p) => choiceById.get(p.id)?.visibility === "include",
  );
  const maskedCount = choices.filter((c) => c.visibility === "mask").length;
  const photoCount = included.filter(
    (p) => hasPhoto(p) && choiceById.get(p.id)?.photo,
  ).length;
  const top = included.find((p) => p.id === chosenTopId) ?? included[0];
  const publish: PublishSettings = {
    people: choices,
    fields,
    topId: top?.id ?? "",
  };

  const updateChoice = (id: string, patch: Partial<PersonChoice>) =>
    setChoices((current) =>
      current.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    );
  const includeOnly = (ids: ReadonlySet<string>) =>
    setChoices((current) =>
      current.map((c) => ({
        ...c,
        visibility: ids.has(c.id) ? "include" : "exclude",
      })),
    );
  const idsOf = (people: Person[]) => new Set(people.map((p) => p.id));
  const setAllPhotos = (photo: boolean) =>
    setChoices((current) => current.map((c) => ({ ...c, photo })));

  const submit = async () => {
    if (step === "select") {
      if (top) setStep("confirm");
      return;
    }
    setExporting(true);
    setError(null);
    try {
      setSavedPath(await onExport(publish));
    } catch (reason) {
      setError(`書き出せませんでした。${reason}`);
    }
    setExporting(false);
  };

  if (savedPath !== null) {
    return (
      <Modal title="書き出しました" onClose={onClose} onSubmit={onClose}>
        <p className="path">{savedPath}</p>
        <p>渡す前に一度開いて、見せたくない情報がないか確認してください。</p>
        <div className="dialog-actions">
          <button type="submit" className="primary">
            閉じる
          </button>
        </div>
      </Modal>
    );
  }

  if (step === "confirm" && top) {
    const family = buildPublicFamily(data, publish);
    const mentions = findHiddenNames(data, publish, family);
    const deathHints = findDeathHints(data, publish, family);
    const guessable = findGuessableMaidenNames(data, publish);
    return (
      <Modal title="書き出す前の確認" wide onClose={onClose} onSubmit={submit}>
        <dl className="export-summary">
          <div>
            <dt>含める人（{included.length}人）</dt>
            <dd>{included.map(displayName).join("、")}</dd>
          </div>
          <div>
            <dt>名前を伏せる人</dt>
            <dd>{maskedCount}人</dd>
          </div>
          <div>
            <dt>写真</dt>
            <dd>{photoCount}枚</dd>
          </div>
          <div>
            <dt>含める項目</dt>
            <dd>
              {[
                "名前",
                ...PUBLIC_FIELDS.filter((f) => fields.includes(f)).map(
                  (f) => FIELD_LABELS[f],
                ),
              ].join("、")}
            </dd>
          </div>
          <div>
            <dt>最初の中心の人</dt>
            <dd>{displayName(top)}</dd>
          </div>
        </dl>
        {mentions.length > 0 && (
          <div className="caution" role="alert">
            <p>
              含めない人や伏せた人の名前、または含めない旧姓が、次の場所に書かれています。
            </p>
            <ul>
              {mentions.map(({ name, place }) => (
                <li key={`${name}-${place}`}>
                  「{name}」: {place}
                </li>
              ))}
            </ul>
          </div>
        )}
        {deathHints.length > 0 && (
          <div className="caution" role="alert">
            <p>
              没したことや、その時期が推測できる言葉が、次の場所に書かれています。
            </p>
            <ul>
              {deathHints.map(({ word, place }, index) => (
                <li key={index}>
                  「{word}」: {place}
                </li>
              ))}
            </ul>
            <p>
              このまま書き出せます。すべては見つけられないため、書き出したファイルを開いて確認してください。
            </p>
          </div>
        )}
        {guessable.length > 0 && (
          <p className="caution" role="alert">
            {guessable.map((p) => `「${displayName(p)}」`).join("")}
            の旧姓は入れませんが、名前を含める親や兄弟姉妹の姓から推測できます。
          </p>
        )}
        <p className="caution">
          ファイルを受け取った人は、誰でも中身を見られます。パスワードで守ることはできないので、渡す相手を選んでください。OneDriveなどの同期フォルダに保存すると、クラウドにもコピーされます。
        </p>
        <p className="error" role="alert">
          {error}
        </p>
        <div className="dialog-actions">
          <button
            type="button"
            onClick={() => setStep("select")}
            disabled={exporting}
          >
            選び直す
          </button>
          <button type="submit" className="primary" disabled={exporting}>
            保存場所を選ぶ
          </button>
        </div>
      </Modal>
    );
  }

  const currentTop = displayName(
    data.people.find((p) => p.id === currentTopId),
  );
  return (
    <Modal
      title="閲覧専用HTMLを書き出す"
      wide
      onClose={onClose}
      onSubmit={submit}
    >
      <p>
        見るだけの家系図を、1つのファイルにします。選ばなかった情報は、ファイルに入りません。
      </p>
      <div className="bulk">
        <span>まとめて選ぶ</span>
        <button type="button" onClick={() => includeOnly(idsOf(data.people))}>
          全員
        </button>
        <button
          type="button"
          onClick={() =>
            includeOnly(
              collectLine(data.relations, currentTopId, "ancestors").add(
                currentTopId,
              ),
            )
          }
        >
          {currentTop}と先祖
        </button>
        <button
          type="button"
          onClick={() =>
            includeOnly(
              idsOf(selectVisible(data, "focus", currentTopId).people),
            )
          }
        >
          {currentTop}の核家族
        </button>
        <button type="button" onClick={() => includeOnly(new Set())}>
          すべて外す
        </button>
      </div>
      {data.people.some(hasPhoto) && (
        <div className="bulk">
          <span>写真</span>
          <button type="button" onClick={() => setAllPhotos(true)}>
            すべて入れる
          </button>
          <button type="button" onClick={() => setAllPhotos(false)}>
            すべて入れない
          </button>
        </div>
      )}
      <ul className="publish-list">
        {data.people.map((person) => {
          const choice = choiceById.get(person.id)!;
          const name = displayName(person);
          return (
            <li key={person.id}>
              <span className="publish-name">
                {name}
                {person.role && <small>{person.role}</small>}
                {saved && !savedChoices.has(person.id) && (
                  <strong>新しい人</strong>
                )}
              </span>
              <select
                aria-label={`${name}の見せ方`}
                value={choice.visibility}
                onChange={(e) =>
                  updateChoice(person.id, {
                    visibility: e.target.value as Visibility,
                  })
                }
              >
                {Object.entries(VISIBILITY_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <label className="publish-photo">
                {hasPhoto(person) && (
                  <>
                    <input
                      type="checkbox"
                      checked={choice.photo && choice.visibility === "include"}
                      disabled={choice.visibility !== "include"}
                      onChange={(e) =>
                        updateChoice(person.id, { photo: e.target.checked })
                      }
                    />
                    写真
                  </>
                )}
              </label>
            </li>
          );
        })}
      </ul>
      <fieldset className="choice">
        <legend>名前のほかに含める項目</legend>
        {PUBLIC_FIELDS.map((field) => (
          <label key={field}>
            <input
              type="checkbox"
              checked={fields.includes(field)}
              onChange={(e) =>
                setFields(
                  e.target.checked
                    ? [...fields, field]
                    : fields.filter((f) => f !== field),
                )
              }
            />
            {FIELD_LABELS[field]}
          </label>
        ))}
        <p className="hint">
          性別を含めると、続柄が「父」「娘」などになります。含めなければ「親」「子」です。兄・弟などの上下は、生年月日も含めたときだけ出ます。「続柄・立場のメモ」を含めると、書いたとおりに伝わります。「没年月日」を含めると、「存命・没」を含めなくても、没したことが伝わります。
        </p>
      </fieldset>
      {top && (
        <label className="field">
          最初の中心の人
          <select
            value={top.id}
            onChange={(e) => setChosenTopId(e.target.value)}
          >
            {included.map((person) => (
              <option key={person.id} value={person.id}>
                {displayName(person)}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="dialog-actions">
        <span className="hint push-left">
          含める {included.length}人・伏せる {maskedCount}人・写真 {photoCount}
          枚
        </span>
        <button type="button" onClick={onClose}>
          キャンセル
        </button>
        <button type="submit" className="primary" disabled={!top}>
          確認へ進む
        </button>
      </div>
    </Modal>
  );
}
