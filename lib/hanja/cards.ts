// 카드 순서 정하기·훈음 표시 (순수 함수, 순서는 저장하지 않는다)

export type Pair = { meanings: string[]; readings: string[] };

/** Fisher-Yates 셔플. 원본은 바꾸지 않는다. */
export function shuffle<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/** 횟수 오름차순으로 묶고, 같은 횟수끼리는 랜덤으로 섞은 한자 순서. */
export function orderHanja(
  counts: Record<string, number>,
  random: () => number = Math.random,
): string[] {
  const groups = new Map<number, string[]>();
  for (const [h, n] of Object.entries(counts)) {
    const count = Number.isFinite(n) ? n : 0;
    const group = groups.get(count);
    if (group) group.push(h);
    else groups.set(count, [h]);
  }
  return [...groups.keys()]
    .sort((a, b) => a - b)
    .flatMap((count) => shuffle(groups.get(count)!, random));
}

/** pairs → 한 줄씩. 예: "즐길 락", "틈, 겨를 가". pairs가 비면 meanings/readings로 대신한다. */
export function formatLines(
  pairs: unknown,
  meanings: string[] = [],
  readings: string[] = [],
): string[] {
  if (Array.isArray(pairs)) {
    const lines = pairs
      .map((p) => {
        const m = Array.isArray(p?.meanings) ? p.meanings.join(", ") : "";
        const r = Array.isArray(p?.readings) ? p.readings.join(", ") : "";
        return [m, r].filter(Boolean).join(" ");
      })
      .filter(Boolean);
    if (lines.length > 0) return lines;
  }
  const fallback = [meanings.join(", "), readings.join(", ")].filter(Boolean).join(" ");
  return fallback ? [fallback] : [];
}
