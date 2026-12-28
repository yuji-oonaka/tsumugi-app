import { describe, expect, it } from "vitest";
import {
  buildPublicFamily,
  PUBLIC_FIELDS,
  type PublicField,
} from "../domain/publicFamily";
import { loadSample } from "../io/loadSample";
import { createViewerHtml } from "./createViewerHtml";

const assets = { js: "start()", css: "body{}" };
const PHOTO = "data:image/jpeg;base64,PHOTO";

function build(fields: PublicField[] = []) {
  const data = loadSample();
  data.people[0].photoData = PHOTO;
  data.people[0].lifeStatus = "没";
  data.people[0].death = "1998-11-23";
  return buildPublicFamily(data, {
    people: data.people.map((p) => ({
      id: p.id,
      visibility:
        p.id === "p5" ? "mask" : p.id === "p3" ? "exclude" : "include",
      photo: true,
    })),
    fields,
    topId: "p4",
  });
}

describe("createViewerHtml", () => {
  it("スクリプトなしでも、図と一覧が読める", () => {
    const html = createViewerHtml(build(["job"]), assets);
    const body = html.slice(0, html.indexOf("<script"));
    expect(body.match(/class="card[ "]/g)).toHaveLength(8);
    expect(body).toContain("<h3>架空 健</h3>");
    expect(body).toContain("教師");
    expect(body).toContain("<svg");
  });

  it("スクリプトなしでも、家族の名前から一覧のその人へ移れる", () => {
    const html = createViewerHtml(build(), assets);
    const targets = [...html.matchAll(/href="#(person-[^"]+)"/g)];
    expect(targets.length).toBeGreaterThan(0);
    for (const [, id] of targets) expect(html).toContain(`id="${id}"`);
  });

  it("伏せた人・含めない人・選ばなかった項目が、どこにも残らない", () => {
    const html = createViewerHtml(build(), assets);
    expect(html).not.toMatch(/優子|次郎|教師|1960|昭和|アルバム/);
    expect(html).toContain("非公開");
  });

  it("存命・没の区分と没年月日は、選んだものだけを書き出す", () => {
    const write = (fields: PublicField[]) =>
      createViewerHtml(build(fields), assets);

    const others = write(
      PUBLIC_FIELDS.filter((f) => f !== "lifeStatus" && f !== "death"),
    );
    expect(others).toContain("1932-04-10");
    expect(others).not.toMatch(/没|存命|1998-11-23/);

    const status = write(["lifeStatus"]);
    expect(status).toContain("<dt>存命・没</dt><dd>没</dd>");
    expect(status).not.toMatch(/没年月日|1998-11-23/);

    const death = write(["death"]);
    expect(death).toContain(
      "<dt>没年月日</dt><dd>1998-11-23（平成10年11月23日）</dd>",
    );
    expect(death).not.toContain("存命");
  });

  it("使用しているソフトウェアのライセンス文を入れる", () => {
    const html = createViewerHtml(build(), assets);
    expect(html).toContain("react-dom");
    expect(html).toContain("Permission is hereby granted, free of charge");
    expect(html).toMatch(/Copyright \(c\) Meta Platforms/);
  });

  it("写真は、ファイルの中に1回だけ入れる", () => {
    const html = createViewerHtml(build(), assets);
    expect(html.split(PHOTO)).toHaveLength(2);
  });

  it("名前や項目にHTMLが書かれていても、命令として扱わない", () => {
    const family = build();
    family.people[0].name = "</script><script>alert(1)</script><!--";
    const html = createViewerHtml(family, assets);
    expect(html.match(/<script/g)).toHaveLength(2);
    expect(html.match(/<\/script/g)).toHaveLength(2);
    expect(html).not.toContain("<!--");
    const json = html.match(/id="family">(.*)<\/script>/)![1];
    expect(JSON.parse(json).people[0].name).toBe(family.people[0].name);
  });

  it("埋め込むスクリプトの中の終了タグで、途中で切れない", () => {
    const html = createViewerHtml(build(), {
      js: 'a="</script><!--"',
      css: "",
    });
    expect(html).toContain('a="<\\/script><\\!--"');
  });

  it("外部との通信を許可しない", () => {
    const html = createViewerHtml(build(), assets);
    expect(html).toContain("default-src 'none'");
    expect(html).not.toMatch(/(src|href)="https?:/);
  });
});
