import { describe, expect, it } from "vitest";
import {
  cropRect,
  initialCrop,
  MAX_ZOOM,
  moveCrop,
  zoomCrop,
} from "./photoCrop";

describe("photoCrop", () => {
  it("最初は、短い辺いっぱいの正方形を中央に取る", () => {
    const wide = { width: 400, height: 100 };
    expect(cropRect(wide, initialCrop(wide))).toEqual({
      x: 150,
      y: 0,
      side: 100,
    });
    const tall = { width: 100, height: 400 };
    expect(cropRect(tall, initialCrop(tall))).toEqual({
      x: 0,
      y: 150,
      side: 100,
    });
  });

  it("拡大すると、中央を保ったまま範囲が狭くなる", () => {
    const size = { width: 400, height: 200 };
    const crop = zoomCrop(size, initialCrop(size), 2);
    expect(cropRect(size, crop)).toEqual({ x: 150, y: 50, side: 100 });
  });

  it("動かす量は範囲の1辺に対する割合で、拡大中は細かく動く", () => {
    const size = { width: 400, height: 200 };
    const crop = zoomCrop(size, initialCrop(size), 2);
    expect(cropRect(size, moveCrop(size, crop, 0.1, -0.1))).toEqual({
      x: 160,
      y: 40,
      side: 100,
    });
  });

  it("画像の外には出ない", () => {
    const size = { width: 400, height: 200 };
    const corner = moveCrop(size, zoomCrop(size, initialCrop(size), 4), 99, 99);
    expect(cropRect(size, corner)).toEqual({ x: 350, y: 150, side: 50 });
    // 端に寄せたまま縮小しても、はみ出さない
    expect(cropRect(size, zoomCrop(size, corner, 1))).toEqual({
      x: 200,
      y: 0,
      side: 200,
    });
  });

  it("拡大率を決めた範囲に収める", () => {
    const size = { width: 100, height: 100 };
    const crop = initialCrop(size);
    expect(zoomCrop(size, crop, 0.1).zoom).toBe(1);
    expect(zoomCrop(size, crop, 100).zoom).toBe(MAX_ZOOM);
  });
});
