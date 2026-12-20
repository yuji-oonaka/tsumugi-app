import { build, type Plugin } from "vite";

const MODULE_ID = "virtual:viewer-assets";
const RESOLVED_ID = `\0${MODULE_ID}`;

/**
 * 閲覧専用HTMLの画面（src/viewer/main.tsx）を、JSとCSSの文字列1つずつにまとめ、
 * アプリから import できるようにする。
 */
export function viewerAssets(): Plugin {
  return {
    name: "viewer-assets",
    resolveId(id) {
      return id === MODULE_ID ? RESOLVED_ID : undefined;
    },
    async load(id) {
      if (id !== RESOLVED_ID) return;
      const result = await build({
        configFile: false,
        logLevel: "warn",
        mode: "production",
        // 開発用サーバーの中でまとめても、開発用の命令（jsxDEV）を混ぜない。
        // 混ざると、書き出したHTMLでスクリプトが動かなくなる
        oxc: { jsx: { runtime: "automatic", development: false } },
        define: { "process.env.NODE_ENV": '"production"' },
        build: {
          write: false,
          modulePreload: false,
          cssCodeSplit: false,
          // 数年前のスマホのブラウザでも開けるようにする
          target: ["es2020", "safari15", "chrome100"],
          rollupOptions: {
            input: "src/viewer/main.tsx",
            output: { format: "iife" },
          },
        },
      });
      if (!("output" in result)) throw new Error("閲覧用の画面を作れません");

      let js = "";
      let css = "";
      for (const file of result.output) {
        if (file.type === "chunk") {
          js += file.code;
          // 開発中に閲覧用の画面を直したら、作り直す
          for (const source of file.moduleIds) {
            if (!source.includes("node_modules") && !source.startsWith("\0")) {
              this.addWatchFile(source);
            }
          }
        } else if (file.fileName.endsWith(".css")) {
          css += file.source;
        }
      }
      return `export default ${JSON.stringify({ js, css })};`;
    },
  };
}
