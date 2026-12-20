import type { SquareRect } from "../domain/photoCrop";

/** 保存する写真の1辺（px） */
const PHOTO_SIZE = 480;
const JPEG_QUALITY = 0.85;

export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];

/** 写真を開く。撮影時の向きは自動で直る。開けなければ、利用者向けの説明を投げる */
export async function openPhoto(file: File): Promise<ImageBitmap> {
  if (!PHOTO_TYPES.includes(file.type)) {
    const isHeic = /\.hei[cf]$/i.test(file.name);
    throw new Error(
      isHeic
        ? "iPhoneのHEIC形式には対応していません。JPEGに変換してから選んでください。"
        : "JPEG・PNG・WebPの写真を選んでください。",
    );
  }
  try {
    return await createImageBitmap(file);
  } catch {
    throw new Error(
      "写真を開けませんでした。ファイルが壊れている可能性があります。",
    );
  }
}

/** 指定した範囲を、保存用のJPEG（data URL）にする。撮影場所などの情報は残らない */
export function toPhotoData(image: ImageBitmap, rect: SquareRect): string {
  // 小さい範囲を引き伸ばしても画質は上がらないため、元の大きさのままにする
  const size = Math.min(PHOTO_SIZE, Math.round(rect.side));
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  drawCrop(canvas, image, rect);
  return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
}

/** 指定した範囲を canvas いっぱいに描く。透明な部分は白くする */
export function drawCrop(
  canvas: HTMLCanvasElement,
  image: ImageBitmap,
  { x, y, side }: SquareRect,
) {
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = "high";
  context.drawImage(image, x, y, side, side, 0, 0, canvas.width, canvas.height);
}
