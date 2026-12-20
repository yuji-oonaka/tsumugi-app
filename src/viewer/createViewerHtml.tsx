import { renderToStaticMarkup } from "react-dom/server";
import type { PublicFamily } from "../domain/publicFamily";
import { StaticFamily } from "./StaticFamily";

/** 閲覧用の画面（main.tsx）を1つにまとめたもの */
export interface ViewerAssets {
  js: string;
  css: string;
}

// ファイルの外とは一切通信させない
const CONTENT_POLICY =
  "default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'";

/** HTMLに埋め込んだスクリプトが、途中で終わったとみなされないようにする */
const escapeScript = (js: string) =>
  js.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");

/** 1つのファイルだけで開ける、閲覧専用のHTMLを作る */
export function createViewerHtml(
  family: PublicFamily,
  { js, css }: ViewerAssets,
): string {
  const fallback = renderToStaticMarkup(<StaticFamily family={family} />);
  // 写真は fallback の一覧から読み取るため、ここには入れない
  const json = JSON.stringify({
    ...family,
    people: family.people.map((person) => ({ ...person, photoData: "" })),
  }).replace(/</g, "\\u003c");

  return `<!doctype html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${CONTENT_POLICY}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>つむぎ 家系図</title>
<style>${css}</style>
</head>
<body>
<div id="root">${fallback}</div>
<script type="application/json" id="family">${json}</script>
<script>${escapeScript(js)}</script>
</body>
</html>
`;
}
