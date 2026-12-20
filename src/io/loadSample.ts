import sampleText from "../../samples/sample-family-v5.json?raw";
import { parseFamilyJson } from "./parseFamilyJson";

/** ローカル保存を実装するまでの仮データ（架空の人物のみ） */
export function loadSample() {
  return parseFamilyJson(sampleText);
}
