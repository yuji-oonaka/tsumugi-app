export interface ImageSize {
  width: number;
  height: number;
}

/** 正方形の切り抜き範囲。座標は元の画像のピクセル */
export interface Crop {
  /** 1 で短い辺いっぱい。大きいほど狭い範囲を拡大する */
  zoom: number;
  centerX: number;
  centerY: number;
}

export interface SquareRect {
  x: number;
  y: number;
  side: number;
}

export const MAX_ZOOM = 8;

const clamp = (value: number, min: number, max: number) =>
  Math.min(Math.max(value, min), max);

/** 範囲が画像の外に出ないように直す */
function keepInside(size: ImageSize, crop: Crop): Crop {
  const zoom = clamp(crop.zoom, 1, MAX_ZOOM);
  const half = Math.min(size.width, size.height) / zoom / 2;
  return {
    zoom,
    centerX: clamp(crop.centerX, half, size.width - half),
    centerY: clamp(crop.centerY, half, size.height - half),
  };
}

export function initialCrop({ width, height }: ImageSize): Crop {
  return { zoom: 1, centerX: width / 2, centerY: height / 2 };
}

export function cropRect(size: ImageSize, crop: Crop): SquareRect {
  const side = Math.min(size.width, size.height) / crop.zoom;
  return { x: crop.centerX - side / 2, y: crop.centerY - side / 2, side };
}

/** 範囲を動かす。移動量は、範囲の1辺を1とした割合 */
export function moveCrop(
  size: ImageSize,
  crop: Crop,
  dx: number,
  dy: number,
): Crop {
  const { side } = cropRect(size, crop);
  return keepInside(size, {
    ...crop,
    centerX: crop.centerX + dx * side,
    centerY: crop.centerY + dy * side,
  });
}

export function zoomCrop(size: ImageSize, crop: Crop, zoom: number): Crop {
  return keepInside(size, { ...crop, zoom });
}
