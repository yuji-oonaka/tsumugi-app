/// <reference types="vite/client" />

/** 閲覧専用HTMLの画面をまとめたもの（viewerAssetsPlugin.ts が作る） */
declare module "virtual:viewer-assets" {
  const assets: { js: string; css: string };
  export default assets;
}
