/** 全角・半角、大文字・小文字、空白の違いを無視して比べられる形にする */
const normalize = (text: string) =>
  text.normalize("NFKC").toLowerCase().replace(/\s/g, "");

/**
 * 検索の言葉が、文字列のどこかに含まれるか。
 * 空白で区切った言葉は、順番を問わず、すべて含まれていれば一致とする。
 */
export function matchesQuery(texts: readonly string[], query: string): boolean {
  const target = texts.map(normalize).join("\n");
  return query
    .split(/\s+/)
    .map(normalize)
    .every((word) => target.includes(word));
}
