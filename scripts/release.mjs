// 配布用のインストーラーを作る: npm run release
// 実行ファイルに、ビルドしたPCのユーザー名を含むパスが残らないようにする

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { findOutdatedNotices } from "./licenses.mjs";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const home = homedir();
const targetDir = resolve(
  process.env.CARGO_TARGET_DIR ?? join(root, "src-tauri", "target"),
);

// 部品を更新したのに、ライセンス表示が古いまま配布しないようにする
const outdated = findOutdatedNotices();
if (outdated.length > 0) {
  console.error(
    "ライセンス表示が古くなっています。npm run licenses で作り直し、差分を確認してください。",
  );
  process.exit(1);
}

// 後に書いたものが優先されるため、広い範囲から順に並べる
const remaps = [
  [home, "~"],
  [root, "tsumugi"],
];
const result = spawnSync("npx tauri build", {
  cwd: root,
  shell: true,
  stdio: "inherit",
  env: {
    ...process.env,
    CARGO_ENCODED_RUSTFLAGS: remaps
      .map(([from, to]) => `--remap-path-prefix=${from}=${to}`)
      .join("\x1f"),
  },
});
if (result.status !== 0) process.exit(result.status ?? 1);

const exe = join(targetDir, "release", "tsumugi.exe");
if (!existsSync(exe)) throw new Error(`実行ファイルがありません: ${exe}`);
const contents = readFileSync(exe);
const found = [home, join("Users", basename(home))].some((text) =>
  [text, text.replaceAll("\\", "/")].some(
    (path) =>
      contents.includes(Buffer.from(path, "utf8")) ||
      contents.includes(Buffer.from(path, "utf16le")),
  ),
);
if (found) {
  console.error(
    "実行ファイルに、ユーザー名を含むパスが残っています。このインストーラーは配布しないでください。",
  );
  process.exit(1);
}
console.log(
  `\n配布用のインストーラー: ${join(targetDir, "release", "bundle", "nsis")}`,
);
