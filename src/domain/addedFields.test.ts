import { describe, expect, it } from "vitest";
import { fillAddedFields } from "./addedFields";

describe("fillAddedFields", () => {
  it("ない項目だけを空で補い、元の値は書き換えない", () => {
    const input = {
      people: [
        { id: "a", name: "架空 健", maidenName: "見本", death: "1999" },
        null,
      ],
      relations: [],
    };
    const before = structuredClone(input);
    expect(fillAddedFields(input)).toEqual({
      people: [
        {
          id: "a",
          name: "架空 健",
          familyName: "",
          givenName: "",
          maidenName: "見本",
          lifeStatus: "",
          death: "1999",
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
      expect(fillAddedFields(input)).toBe(input);
    },
  );
});
