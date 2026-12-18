import { describe, expect, it } from "vitest";
import { formatLines, orderHanja, shuffle } from "@/lib/hanja/cards";

// 결정적인 난수(테스트용)
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

describe("orderHanja", () => {
  it("횟수가 낮은 한자가 먼저 나온다", () => {
    const order = orderHanja({ 家: 3, 歌: 0, 價: 1, 加: 0, 可: 2 }, seeded(1));
    expect(order.slice(0, 2).sort()).toEqual(["歌", "加"].sort());
    expect(order.slice(2)).toEqual(["價", "可", "家"]);
  });

  it("같은 횟수끼리는 호출마다 순서가 달라질 수 있다", () => {
    const counts = Object.fromEntries("甲乙丙丁戊己庚辛壬癸".split("").map((h) => [h, 0]));
    const a = orderHanja(counts, seeded(1));
    const b = orderHanja(counts, seeded(2));
    expect(a).not.toEqual(b);
    expect([...a].sort()).toEqual([...b].sort());
  });

  it("빈 방은 빈 배열", () => {
    expect(orderHanja({})).toEqual([]);
  });
});

describe("shuffle", () => {
  it("원본을 바꾸지 않고 같은 원소를 돌려준다", () => {
    const src = [1, 2, 3, 4, 5];
    const out = shuffle(src, seeded(7));
    expect(src).toEqual([1, 2, 3, 4, 5]);
    expect([...out].sort()).toEqual(src);
  });
});

describe("formatLines", () => {
  it("pairs를 짝 단위 한 줄씩, 훈이 여럿이면 쉼표로 잇는다", () => {
    expect(
      formatLines([
        { meanings: ["즐길"], readings: ["락"] },
        { meanings: ["틈", "겨를"], readings: ["가"] },
      ]),
    ).toEqual(["즐길 락", "틈, 겨를 가"]);
  });

  it("pairs가 비면 meanings/readings로 대신한다", () => {
    expect(formatLines([], ["집"], ["가"])).toEqual(["집 가"]);
  });
});
