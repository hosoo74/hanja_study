import { describe, expect, it } from "vitest";
import { extractHanja } from "@/lib/hanja/extract";

describe("extractHanja", () => {
  it("한글·영문·숫자·기호가 섞인 글에서 한자만 남긴다", () => {
    expect(extractHanja("學問은 study 123 입니다! 樂-書.")).toEqual([
      "學",
      "問",
      "樂",
      "書",
    ]);
  });

  it("중복을 없애고 처음 나온 순서를 지킨다", () => {
    expect(extractHanja("天地人天地")).toEqual(["天", "地", "人"]);
  });

  it("한자가 없으면 빈 배열", () => {
    expect(extractHanja("")).toEqual([]);
    expect(extractHanja("한글 only 123 !?")).toEqual([]);
  });

  it("호환 한자(U+F900대)는 NFC 정규화로 일반 한자와 같게 취급한다", () => {
    // U+F900(豈)은 NFC에서 U+8C48로 바뀐다
    const result = extractHanja("\uF900");
    expect(result).toEqual(["\u8C48"]);
    expect(extractHanja("\uF900\u8C48")).toHaveLength(1);
  });

  it("々, 〇 같은 기호는 한자로 세지 않는다", () => {
    expect(extractHanja("々〇")).toEqual([]);
  });

  it("확장 영역(서로게이트 쌍) 한자도 한 글자로 센다", () => {
    expect(extractHanja("𠀀A")).toEqual(["𠀀"]);
  });
});
