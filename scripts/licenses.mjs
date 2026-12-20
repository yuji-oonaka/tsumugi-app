// アプリと閲覧専用HTMLに入れる、使用部品のライセンス表示を作る
//   npm run licenses          作り直す
//   npm run licenses -- --check  今の部品と合っているかだけを確かめる（npm run release が使う）

import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const TARGET = "x86_64-pc-windows-msvc";
const extraText = (name) => join(root, "scripts", "license-texts", name);

/** ライセンス文が部品に同梱されていないもの。公式の配布元から取得した文か、同じ配布元の部品の文を使う */
const MISSING_TEXTS = {
  "webview2-com": extraText("webview2-rs.txt"),
  "webview2-com-macros": extraText("webview2-rs.txt"),
  "webview2-com-sys": extraText("webview2-rs.txt"),
  "alloc-stdlib": { sameAs: "alloc-no-stdlib" },
  selectors: { sameAs: "cssparser" },
};

const cargo = (...args) =>
  execFileSync("cargo", args, {
    cwd: join(root, "src-tauri"),
    encoding: "utf8",
    maxBuffer: 1 << 28,
    stdio: ["ignore", "pipe", "ignore"],
  });
const read = (path) =>
  readFileSync(path, "utf8")
    .replace(/^\uFEFF/, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+$/gm, "")
    .trim();
const licenseFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true })
    .filter(
      (f) =>
        f.isFile() &&
        /^(licen[sc]e|copying|copyright|notice|unlicense)/i.test(f.name),
    )
    .map((f) => f.name)
    .sort();

/** 「MIT か Apache-2.0」のように選べる部品では MIT を選び、その文だけを入れる */
function chooseFiles(license, files) {
  const canChooseMit =
    /\bMIT\b/.test(license) &&
    /\bOR\b|\//.test(license) &&
    !/AND/.test(license);
  const mit = files.filter((f) => /mit\b/i.test(f));
  return canChooseMit && mit.length > 0
    ? [...mit, ...files.filter((f) => /^(notice|copyright)/i.test(f))]
    : files;
}

function rustPackages() {
  const metadata = JSON.parse(
    cargo(
      ...["metadata", "--format-version", "1", "--locked"],
      ...["--filter-platform", TARGET],
    ),
  );
  const byId = new Map(
    metadata.packages.map((p) => [`${p.name} ${p.version}`, p]),
  );
  const used = new Set(
    cargo(
      ...["tree", "--target", TARGET, "-e", "normal", "--locked"],
      ...["--prefix", "none", "--format", "{p}"],
    )
      .split("\n")
      .map((line) => line.match(/^(\S+) v(\S+)/))
      .filter((m) => m && m[1] !== "tsumugi")
      .map((m) => `${m[1]} ${m[2]}`),
  );
  const textsOf = (p) => {
    const dir = dirname(p.manifest_path);
    const files = chooseFiles(p.license, licenseFiles(dir));
    if (files.length > 0) return files.map((f) => read(join(dir, f)));
    const fallback = MISSING_TEXTS[p.name];
    if (typeof fallback === "string") return [read(fallback)];
    const same = [...used].find((id) => id.startsWith(`${fallback?.sameAs} `));
    if (!same) throw new Error(`ライセンス文がありません: ${p.name}`);
    return textsOf(byId.get(same));
  };
  return [...used].sort().map((id) => {
    const p = byId.get(id);
    if (!p?.license) throw new Error(`ライセンスがわかりません: ${id}`);
    return {
      id,
      name: p.name,
      version: p.version,
      license: p.license.replaceAll("/", " OR "),
      url: p.repository ?? `https://crates.io/crates/${p.name}`,
      texts: textsOf(p),
    };
  });
}

function npmPackages(names) {
  return names.map((name) => {
    const dir = join(root, "node_modules", name);
    const p = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
    const url = (p.repository?.url ?? p.repository ?? "").replace(
      /^git\+|\.git$/g,
      "",
    );
    return {
      id: `${name} ${p.version}`,
      name,
      version: p.version,
      license: p.license,
      url,
      texts: chooseFiles(p.license, licenseFiles(dir)).map((f) =>
        read(join(dir, f)),
      ),
    };
  });
}

/** 部品の中に組み込まれていて、上の一覧には出ないもの */
function bundledPackages() {
  const docs = join(
    execFileSync("rustc", ["--print", "sysroot"], { encoding: "utf8" }).trim(),
    "share/doc/rust/licenses",
  );
  return [
    {
      id: "Rust Standard Library",
      license: "MIT OR Apache-2.0, Unicode-3.0",
      url: "https://github.com/rust-lang/rust",
      texts: [
        "Copyright (c) The Rust Project Developers (see https://thanks.rust-lang.org)\n\n" +
          read(join(docs, "MIT.txt")),
        read(join(docs, "Unicode-3.0.txt")),
      ],
    },
    {
      id: "Microsoft Edge WebView2 Loader",
      license: "BSD-3-Clause",
      url: "https://www.nuget.org/packages/Microsoft.Web.WebView2",
      texts: [
        read(extraText("webview2-loader.txt")),
        read(extraText("webview2-loader-notice.txt")),
      ],
    },
  ];
}

const RULE = "=".repeat(72);

function listPackages(packages) {
  return packages.map((p) => `- ${p.id} (${p.license})\n  ${p.url}`).join("\n");
}

/** 同じ文は1回だけ載せ、使っている部品の名前を並べる */
function listTexts(packages) {
  const byText = new Map();
  for (const p of packages) {
    for (const text of new Set(p.texts)) {
      byText.set(text, [...(byText.get(text) ?? []), p.id]);
    }
  }
  return [...byText]
    .map(([text, ids]) => `${RULE}\n${ids.join(", ")}\n${RULE}\n\n${text}`)
    .join("\n\n\n");
}

function appNotice(packages) {
  const mpl = packages.filter((p) => /MPL/.test(p.license));
  return `つむぎが使用しているソフトウェアのライセンス

このアプリには、次のソフトウェアが含まれています。それぞれの著作権は、各権利者にあります。
複数のライセンスから選べるもののうち、MIT License を選べるものは、それを選んで使用しています。

■ MPL-2.0 のソフトウェアの入手先

次のソフトウェアは Mozilla Public License 2.0 で提供されています。変更は加えていません。
ソースコードは、下のアドレスから入手できます。

${mpl
  .map(
    (p) => `- ${p.id}
  ソースコード: https://static.crates.io/crates/${p.name}/${p.name}-${p.version}.crate
  配布ページ: https://crates.io/crates/${p.name}/${p.version}
  開発元: ${p.url}`,
  )
  .join("\n")}

■ 一覧

${listPackages(packages)}

■ ライセンス文

${listTexts(packages)}
`;
}

function viewerNotice(packages) {
  return `この家系図の表示には、次のソフトウェアを使用しています。

${listPackages(packages)}

${[...new Set(packages.flatMap((p) => p.texts))].join("\n\n")}
`;
}

/** 生成したファイルと、今の部品から作った内容の組 */
function buildNotices() {
  const react = npmPackages(["react", "react-dom", "scheduler"]);
  return [
    [
      "app.txt",
      appNotice([
        ...react,
        ...npmPackages(["@tauri-apps/api"]),
        ...bundledPackages(),
        ...rustPackages(),
      ]),
    ],
    ["viewer.txt", viewerNotice(react)],
  ].map(([name, text]) => ({
    path: join(root, "src", "licenses", name),
    text,
  }));
}

/** 表示が今の部品と合っていなければ、そのファイルを返す */
export function findOutdatedNotices() {
  return buildNotices()
    .filter(
      ({ path, text }) =>
        !existsSync(path) ||
        readFileSync(path, "utf8").replace(/\r\n/g, "\n") !== text,
    )
    .map(({ path }) => path);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes("--check")) {
    const outdated = findOutdatedNotices();
    if (outdated.length > 0) {
      console.error(
        `ライセンス表示が古くなっています。npm run licenses で作り直してください。\n${outdated.join("\n")}`,
      );
      process.exit(1);
    }
    console.log("ライセンス表示は、今の部品と合っています。");
  } else {
    for (const { path, text } of buildNotices()) {
      writeFileSync(path, text);
      console.log(`${path}（${Math.round(text.length / 1024)}K文字）`);
    }
  }
}
