export const MAX_SCALE = 2;
/** 指やボタンで縮小できる下限。全体を収めるのに足りなければ、さらに小さくできる */
const MIN_SCALE = 0.3;
/** 最初の表示で縮めてよい下限。これより小さいと名前が読みにくい */
const READABLE_SCALE = 0.65;

export interface Size {
  width: number;
  height: number;
}

/** 全体が収まる倍率。余裕があっても等倍より大きくはしない */
export function fitScale(content: Size, frame: Size): number {
  if (!content.width || !content.height || !frame.width || !frame.height) {
    return 1;
  }
  return Math.min(
    1,
    frame.width / content.width,
    frame.height / content.height,
  );
}

/** 何も操作していないときの倍率。少し縮めれば収まる場合だけ縮める */
export function initialScale(content: Size, frame: Size): number {
  const fit = fitScale(content, frame);
  return fit >= READABLE_SCALE ? fit : 1;
}

export function clampScale(scale: number, fit: number): number {
  return Math.min(MAX_SCALE, Math.max(Math.min(MIN_SCALE, fit), scale));
}
