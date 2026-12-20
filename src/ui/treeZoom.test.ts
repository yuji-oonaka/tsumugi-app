import { describe, expect, it } from "vitest";
import { clampScale, fitScale, initialScale } from "./treeZoom";

const frame = { width: 400, height: 500 };

describe("treeZoom", () => {
  it("縦横の両方が収まる倍率にし、等倍より大きくはしない", () => {
    expect(fitScale({ width: 800, height: 500 }, frame)).toBe(0.5);
    expect(fitScale({ width: 800, height: 2000 }, frame)).toBe(0.25);
    expect(fitScale({ width: 100, height: 100 }, frame)).toBe(1);
  });

  it("大きさがわからないうちは、等倍にする", () => {
    expect(fitScale({ width: 800, height: 500 }, { width: 0, height: 0 })).toBe(
      1,
    );
    expect(fitScale({ width: 0, height: 0 }, frame)).toBe(1);
  });

  it("最初は、少し縮めれば収まるときだけ縮める", () => {
    expect(initialScale({ width: 500, height: 400 }, frame)).toBe(0.8);
    expect(initialScale({ width: 800, height: 400 }, frame)).toBe(1);
  });

  it("上限と下限を守り、大きな家系図は全体が収まるまで縮められる", () => {
    expect(clampScale(5, 1)).toBe(2);
    expect(clampScale(0.1, 0.8)).toBe(0.3);
    expect(clampScale(0.1, 0.15)).toBe(0.15);
    expect(clampScale(0.7, 0.8)).toBe(0.7);
  });
});
