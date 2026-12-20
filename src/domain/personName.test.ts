import { describe, expect, it } from "vitest";
import {
  changeNameParts,
  composeName,
  fillNameFields,
  hasNameMismatch,
  namePartsOf,
  splitName,
} from "./personName";
import { person } from "./testData";

const named = (name: string, familyName = "", givenName = "") => ({
  ...person("a"),
  name,
  familyName,
  givenName,
});

describe("composeName / splitName", () => {
  it("姓と名を空白でつなぎ、片方だけでもよい", () => {
    const compose = (familyName: string, givenName: string) =>
      composeName({ familyName, givenName });
    expect(compose(" 架空 ", "健")).toBe("架空 健");
    expect(compose("", "健")).toBe("健");
    expect(compose("架空", " ")).toBe("架空");
    expect(compose("", "")).toBe("");
  });

  it("空白で2つに分かれる名前だけを分ける", () => {
    const parts = { familyName: "架空", givenName: "健" };
    expect(splitName("架空 健")).toEqual(parts);
    expect(splitName(" 架空　健 ")).toEqual(parts);
    expect(splitName("架空健")).toBeNull();
    expect(splitName("カクウ ケン ジロウ")).toBeNull();
    expect(splitName("")).toBeNull();
  });
});

describe("hasNameMismatch / namePartsOf", () => {
  it("空白の違いは食い違いとみなさず、分けていない人も対象にしない", () => {
    expect(hasNameMismatch(named("架空　健", "架空", "健"))).toBe(false);
    expect(hasNameMismatch(named("架空 健"))).toBe(false);
    expect(hasNameMismatch(named("架空 健一", "架空", "健"))).toBe(true);
  });

  it("食い違うときは、画面に出す名前のほうを使う", () => {
    expect(namePartsOf(named("見本 健", "架空", "健"))).toEqual({
      familyName: "見本",
      givenName: "健",
    });
    expect(namePartsOf(named("健", "", "健"))).toEqual({
      familyName: "",
      givenName: "健",
    });
    expect(namePartsOf(named("架空健"))).toBeNull();
  });
});

describe("changeNameParts", () => {
  it("分けていない人は、入力を消せば元の名前に戻る", () => {
    const initial = named("架空 健");
    const typed = changeNameParts(initial, { familyName: "見本" }, initial);
    expect(typed.name).toBe("見本");
    expect(changeNameParts(typed, { familyName: "" }, initial)).toEqual(
      initial,
    );
  });

  it("分けてある人の姓と名を両方消すと、名前は空になる", () => {
    const initial = named("健", "", "健");
    expect(changeNameParts(initial, { givenName: "" }, initial).name).toBe("");
  });
});

describe("fillNameFields", () => {
  it("ない項目だけを空で補い、元の値は書き換えない", () => {
    const input = {
      people: [{ id: "a", name: "架空 健", maidenName: "見本" }, null],
      relations: [],
    };
    const before = structuredClone(input);
    expect(fillNameFields(input)).toEqual({
      people: [
        {
          id: "a",
          name: "架空 健",
          familyName: "",
          givenName: "",
          maidenName: "見本",
        },
        null,
      ],
      relations: [],
    });
    expect(input).toEqual(before);
  });

  it.each([null, "x", [], {}, { people: "x" }])(
    "人物の一覧がない値は、そのまま返す（%j）",
    (input) => {
      expect(fillNameFields(input)).toBe(input);
    },
  );
});
