import sampleText from "../../samples/sample-family-v5.json?raw";
import type { FamilyData } from "../domain/types";
import { parseFamilyJson } from "./parseFamilyJson";

/** 使い方を試すための架空の家系図。検査に通ることはテストで確認している */
export function loadSample(): FamilyData {
  const result = parseFamilyJson(sampleText);
  if (!result.ok) throw new Error("サンプルデータが不正です");
  return result.data;
}
