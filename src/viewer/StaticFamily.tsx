import { useMemo } from "react";
import { getKinships } from "../domain/kinship";
import type { PublicFamily } from "../domain/publicFamily";
import { getRelatives } from "../domain/relatives";
import { computeTreeLayout } from "../layout/computeTreeLayout";
import licenses from "../licenses/viewer.txt?raw";
import { displayName } from "../ui/displayName";
import { fieldText, PERSON_FIELDS } from "../ui/personFields";
import { hasPhoto } from "../ui/Portrait";
import { RELATIVE_ROLE_LABELS } from "../ui/relationLabels";
import { TreeLegend, TreeView } from "../ui/TreeView";

/** これより多ければ、一覧の前に名前の目次を付ける */
const INDEX_FROM = 10;

/**
 * スクリプトが動かない環境（スマホの簡易表示など）でも読める、図と一覧。
 * スクリプトが動けば、ViewerApp に置き換わる。
 */
export function StaticFamily({ family }: { family: PublicFamily }) {
  const layout = useMemo(() => computeTreeLayout(family), [family]);
  const kinships = getKinships(family, family.topId);
  const nameOf = (id: string) =>
    displayName(family.people.find((p) => p.id === id));
  const listed = family.people.filter(
    (person) => !family.maskedIds.includes(person.id),
  );
  /** 押すと、一覧のその人の場所へ移る名前。名前を伏せた人は一覧にない */
  const nameLinks = (ids: readonly string[]) =>
    ids.map((id) =>
      family.maskedIds.includes(id) ? (
        <span key={id}>{nameOf(id)}</span>
      ) : (
        <a key={id} href={`#person-${id}`}>
          {nameOf(id)}
        </a>
      ),
    );

  return (
    <div className="static">
      <header>
        <h1>つむぎ</h1>
        <p>
          図は横に動かして見られます。中心の人の切り替えや拡大は、SafariやChromeなどのブラウザで開くと使えます。
        </p>
        <p>
          <a href="#people">人物の一覧へ進む</a>
        </p>
      </header>
      <TreeView
        // 写真は一覧にだけ入れる。両方に入れるとファイルが倍の大きさになる
        people={family.people.map((p) => ({ ...p, photoData: "" }))}
        layout={layout}
        mode="all"
        topId={family.topId}
        kinships={kinships}
        selectedId={null}
        onSelect={() => {}}
      />
      <TreeLegend shown={family.people.length} total={family.people.length} />
      <section className="static-list" id="people">
        <h2>人物の一覧</h2>
        <p>名前の下は、「本人」から見た続柄です。</p>
        {listed.length > INDEX_FROM && (
          <nav className="static-index static-names" aria-label="名前の目次">
            {nameLinks(listed.map((person) => person.id))}
          </nav>
        )}
        {listed.map((person) => {
          const relatives = getRelatives(family.relations, person.id);
          const families = (
            [
              ["parent", relatives.parents.map((p) => p.id)],
              ["spouse", relatives.spouses],
              ["sibling", relatives.siblings],
              ["child", relatives.children.map((c) => c.id)],
            ] as const
          ).filter(([, ids]) => ids.length > 0);
          return (
            <article key={person.id} id={`person-${person.id}`}>
              <div className="static-person">
                {hasPhoto(person) && (
                  <img
                    className="portrait"
                    data-photo-of={person.id}
                    src={person.photoData}
                    alt=""
                  />
                )}
                <div>
                  <h3>{displayName(person)}</h3>
                  {kinships.has(person.id) && (
                    <p>{kinships.get(person.id)?.label}</p>
                  )}
                </div>
              </div>
              <dl>
                {PERSON_FIELDS.filter(({ key }) => person[key]).map(
                  ({ key, label }) => (
                    <div key={key}>
                      <dt>{label}</dt>
                      <dd>{fieldText(person, key)}</dd>
                    </div>
                  ),
                )}
                {families.map(([role, ids]) => (
                  <div key={role}>
                    <dt>{RELATIVE_ROLE_LABELS[role]}</dt>
                    <dd className="static-names">{nameLinks(ids)}</dd>
                  </div>
                ))}
              </dl>
            </article>
          );
        })}
      </section>
      <details className="static-licenses">
        <summary>ライセンス</summary>
        {/* 画面を置き換えるときも、main.tsx がここから読み取る */}
        <pre id="licenses" className="license-text">
          {licenses}
        </pre>
      </details>
    </div>
  );
}
