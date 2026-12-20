import { useMemo } from "react";
import { getKinships } from "../domain/kinship";
import type { PublicFamily } from "../domain/publicFamily";
import { getRelatives } from "../domain/relatives";
import { computeTreeLayout } from "../layout/computeTreeLayout";
import { displayName } from "../ui/displayName";
import { PERSON_FIELDS } from "../ui/personFields";
import { hasPhoto } from "../ui/Portrait";
import { RELATIVE_ROLE_LABELS } from "../ui/relationLabels";
import { TreeLegend, TreeView } from "../ui/TreeView";

/**
 * スクリプトが動かない環境（スマホの簡易表示など）でも読める、図と一覧。
 * スクリプトが動けば、ViewerApp に置き換わる。
 */
export function StaticFamily({ family }: { family: PublicFamily }) {
  const layout = useMemo(() => computeTreeLayout(family), [family]);
  const kinships = getKinships(family, family.topId);
  const nameOf = (id: string) =>
    displayName(family.people.find((p) => p.id === id));

  return (
    <div className="static">
      <header>
        <h1>つむぎ</h1>
        <p>
          図は横に動かして見られます。下に一覧があります。中心の人の切り替えなどの操作は、SafariやChromeなどのブラウザで開くと使えます。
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
      <section className="static-list">
        <h2>人物の一覧</h2>
        <p>名前の下は、「本人」から見た続柄です。</p>
        {family.people
          .filter((person) => !family.maskedIds.includes(person.id))
          .map((person) => {
            const relatives = getRelatives(family.relations, person.id);
            const rows = [
              ...PERSON_FIELDS.map(({ key, label }) => [label, person[key]]),
              ...(
                [
                  ["parent", relatives.parents.map((p) => p.id)],
                  ["spouse", relatives.spouses],
                  ["sibling", relatives.siblings],
                  ["child", relatives.children.map((c) => c.id)],
                ] as const
              ).map(([role, ids]) => [
                RELATIVE_ROLE_LABELS[role],
                ids.map(nameOf).join("、"),
              ]),
            ].filter(([, value]) => value);
            return (
              <article key={person.id}>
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
                  <p>{kinships.get(person.id)?.label}</p>
                  <dl>
                    {rows.map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              </article>
            );
          })}
      </section>
    </div>
  );
}
