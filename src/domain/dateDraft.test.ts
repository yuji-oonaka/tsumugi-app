import { describe, expect, it } from "vitest";
import {
  changeCalendar,
  convertWareki,
  EMPTY_DRAFT,
  openDraft,
  parseWareki,
  readDraft,
  type Calendar,
  type DateDraft,
} from "./dateDraft";

const draft = (
  calendar: Calendar,
  year: string,
  month = "",
  day = "",
): DateDraft => ({ calendar, year, month, day });
const read = (...args: Parameters<typeof draft>) => readDraft(draft(...args));

describe("readDraft", () => {
  it("年だけ、年月だけでも、和暦を西暦にして保存する", () => {
    expect(read("昭和", "35").value).toBe("1960");
    expect(read("昭和", "３５", "6").value).toBe("1960-06");
    expect(read("昭和", "35", "6", "15")).toMatchObject({
      value: "1960-06-15",
      preview: "1960年6月15日（昭和35年6月15日）",
    });
    expect(readDraft(EMPTY_DRAFT)).toEqual({ value: "" });
  });

  it.each(["1", "１", "元", "元年", "1年"])("元年を「%s」で受け付ける", (year) => {
    expect(read("平成", year, "2")).toMatchObject({
      value: "1989-02",
      preview: "1989年2月（平成元年2月）",
    });
  });

  it("改元の年は、昭和64年でも平成元年でも同じ値になり、両方を示す", () => {
    const same = { value: "1989", preview: "1989年（昭和64年・平成元年）" };
    expect(read("昭和", "64")).toMatchObject(same);
    expect(read("平成", "元")).toMatchObject(same);
    expect(read("昭和", "64").notice).toBeUndefined();
  });

  it.each([
    ["明治", "45", "7", "30"],
    ["大正", "1", "7", "30"],
    ["大正", "15", "12", "25"],
    ["昭和", "1", "12", "25"],
    ["昭和", "64", "1", "7"],
    ["平成", "1", "1", "8"],
    ["平成", "31", "4", "30"],
    ["令和", "1", "5", "1"],
  ] as const)("%s%s年%s月%s日は、期間の中とみなす", (era, year, month, day) => {
    const result = read(era, year, month, day);
    expect(result.error).toBeUndefined();
    expect(result.notice).toBeUndefined();
  });

  it.each([
    ["昭和", "64", "3", "", "1989-03", "平成元年3月"],
    ["平成", "1", "1", "5", "1989-01-05", "昭和64年1月5日"],
    ["平成", "31", "5", "1", "2019-05-01", "令和元年5月1日"],
    ["大正", "1", "3", "", "1912-03", "明治45年3月"],
  ] as const)(
    "%s%s年%s月%s は、正しい元号を知らせて保存できる",
    (era, year, month, day, value, correct) => {
      const result = read(era, year, month, day);
      expect(result).toMatchObject({ value });
      expect(result.error).toBeUndefined();
      expect(result.notice).toContain(`正しくは${correct}です`);
    },
  );

  it.each([
    ["昭和", "65", "", ""],
    ["昭和", "0", "", ""],
    ["昭和", "", "6", ""],
    ["西暦", "196", "", ""],
    ["西暦", "2023", "2", "29"],
    ["西暦", "abc", "", ""],
  ] as const)("%s「%s」年 %s月 %s日は保存しない", (era, year, month, day) => {
    const result = read(era, year, month, day);
    expect(result.error).toBeTruthy();
    // 入力中の内容が、空とみなされて消えないようにする
    expect(result.value).not.toBe("");
  });

  it("旧暦の月日は、自由入力へ案内する", () => {
    const old = read("明治", "5");
    expect(old.value).toBe("明治5年");
    expect(old.error).toContain("自由に書く");
    expect(read("西暦", "1872", "3").error).toContain("自由に書く");
    expect(read("西暦", "1850")).toMatchObject({
      value: "1850",
      preview: "1850年",
    });
    expect(read("明治", "6", "1", "1").value).toBe("1873-01-01");
  });
});

describe("changeCalendar", () => {
  it("西暦と元号の間では換算する", () => {
    expect(changeCalendar(draft("西暦", "1960", "6"), "昭和")).toMatchObject({
      year: "35",
      month: "6",
    });
    expect(changeCalendar(draft("西暦", "1989"), "平成").year).toBe("元");
    expect(changeCalendar(draft("昭和", "35"), "西暦").year).toBe("1960");
  });

  it("元号で入力した年は、別の元号にしても変えない", () => {
    expect(changeCalendar(draft("昭和", "10"), "平成").year).toBe("10");
  });

  it("矢印キーで元号を順に選んでも、元の西暦の年を保つ", () => {
    let current = draft("西暦", "1920");
    const years = (["明治", "大正", "昭和", "大正", "西暦"] as const).map(
      (next) => (current = changeCalendar(current, next)).year,
    );
    expect(years).toEqual(["1920", "9", "1920", "9", "1920"]);
  });
});

describe("登録済みの日付", () => {
  it("選択式で表せる西暦だけを、選択式で開く", () => {
    expect(openDraft("")).toEqual(EMPTY_DRAFT);
    expect(openDraft("1960年6月")).toEqual(draft("西暦", "1960", "6"));
    expect(openDraft("1850")).toEqual(draft("西暦", "1850"));
    for (const value of [
      "昭和35年ごろ",
      "昭和35年",
      "1960-00-00",
      "1960-02-30",
      "1850-03-01",
    ]) {
      expect(openDraft(value)).toBeNull();
    }
  });

  it("正確な和暦だけを、西暦に直せる", () => {
    expect(convertWareki("昭和３５年 6月15日")).toBe("1960-06-15");
    expect(convertWareki("平成元年")).toBe("1989");
    for (const text of [
      "昭和35年ごろ",
      "昭和65年",
      "昭和64年3月",
      "明治5年",
      "昭和35年0月",
      "昭和",
    ]) {
      expect(convertWareki(text)).toBeNull();
    }
    expect(parseWareki("昭和64年3月")).toEqual(draft("昭和", "64", "3"));
  });
});
