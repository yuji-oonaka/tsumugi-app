import assets from "virtual:viewer-assets";
import { describe, expect, it } from "vitest";

// テストも開発用の設定で動くため、開発版から書き出すときと同じ条件になる
describe("virtual:viewer-assets", () => {
  it("開発中でも、本番用の画面をまとめる", () => {
    // 失敗時に中身がすべて出ないよう、有無だけを比べる
    expect(assets.js.length).toBeGreaterThan(0);
    expect(assets.js.includes("jsxDEV")).toBe(false);
    expect(assets.css.includes(".zoom-controls")).toBe(true);
  });
});
