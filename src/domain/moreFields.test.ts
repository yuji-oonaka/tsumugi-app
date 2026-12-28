import { describe, expect, it } from "vitest";
import { hasMoreFields } from "./moreFields";
import { person } from "./testData";

describe("hasMoreFields", () => {
  const blank = person("a");

  it.each([
    { maidenName: "見本" },
    { photoData: "data:image/jpeg;base64,PHOTO" },
    { era: "昭和" },
    { job: "大工" },
    { role: "長男" },
    { trait: "裁縫が得意" },
    { photoNote: "アルバム1冊目" },
  ])("1つでも入力があれば、あるとみなす（%o）", (patch) => {
    expect(hasMoreFields({ ...blank, ...patch })).toBe(true);
  });

  it("空白だけの項目と、最初から出している項目は数えない", () => {
    expect(
      hasMoreFields({
        ...blank,
        job: " ",
        gender: "女性",
        birth: "1960",
        lifeStatus: "没",
        death: "1998",
      }),
    ).toBe(false);
  });
});
