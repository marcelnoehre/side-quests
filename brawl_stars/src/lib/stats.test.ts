import { describe, expect, it } from "vitest";
import {
  dividerRows,
  pushGoal,
  thresholdBoundary,
  averageTrophies,
  lowest,
  medianTrophies,
  stepCounts,
} from "./stats.ts";

const list = [
  { id: 1, trophies: 556 },
  { id: 2, trophies: 413 },
  { id: 3, trophies: 500 },
  { id: 4, trophies: 0 },
  { id: 5, trophies: 538 },
];

describe("medianTrophies", () => {
  it("returns the middle value", () => {
    expect(medianTrophies(list)).toBe(500);
  });

  it("returns the lower middle value for an even count", () => {
    expect(medianTrophies(list.slice(0, 4))).toBe(413);
  });

  it("is 0 without brawlers", () => {
    expect(medianTrophies([])).toBe(0);
  });
});

describe("averageTrophies", () => {
  it("returns the rounded mean", () => {
    expect(averageTrophies(list)).toBe(401); // 2007 / 5 = 401.4
    expect(averageTrophies([{ trophies: 1 }, { trophies: 2 }])).toBe(2);
  });

  it("is 0 without brawlers", () => {
    expect(averageTrophies([])).toBe(0);
  });
});

describe("lowest", () => {
  it("finds the brawler with the fewest trophies", () => {
    expect(lowest(list)?.id).toBe(4);
    expect(lowest([])).toBeUndefined();
  });
});

describe("stepCounts", () => {
  it("counts brawlers per step and skips empty steps", () => {
    expect(stepCounts(list)).toEqual([
      { step: 0, count: 1 },
      { step: 4, count: 1 },
      { step: 5, count: 3 },
    ]);
  });
});

describe("pushGoal", () => {
  it("is the next step for the lowest brawler", () => {
    const push = [{ trophies: 1101 }, { trophies: 1199 }, { trophies: 1200 }];
    expect(pushGoal(push)).toEqual({
      goal: 1200,
      remaining: 2,
      remainingAverage: 1150,
      missingTrophies: 100, // 99 + 1
      share: 1 / 3,
    });
  });

  it("averages only the brawlers below the goal", () => {
    const push = [{ trophies: 1101 }, { trophies: 1104 }, { trophies: 3000 }];
    expect(pushGoal(push).remainingAverage).toBe(1103); // 1102.5 rounded
    expect(pushGoal(push).missingTrophies).toBe(195); // 99 + 96
  });

  it("moves on once the lowest brawler sits exactly on a step", () => {
    expect(pushGoal([{ trophies: 1200 }, { trophies: 1250 }])).toEqual({
      goal: 1300,
      remaining: 2,
      remainingAverage: 1225,
      missingTrophies: 150, // 100 + 50
      share: 0,
    });
  });

  it("ignores brawlers below the floor (1000 by default)", () => {
    const push = [{ trophies: 0 }, { trophies: 999 }, { trophies: 1101 }];
    expect(pushGoal([...push, { trophies: 1250 }])).toEqual({
      goal: 1200,
      remaining: 1,
      remainingAverage: 1101,
      missingTrophies: 99,
      share: 0.5, // the brawlers below the floor don't count
    });
    expect(pushGoal([{ trophies: 0 }, { trophies: 1000 }]).goal).toBe(1100);
  });

  it("starts at the first step with a floor of 0", () => {
    expect(pushGoal(list, 0)).toEqual({
      goal: 100,
      remaining: 1,
      remainingAverage: 0,
      missingTrophies: 100,
      share: 0.8,
    });
  });

  it("is all zero when no brawler reaches the floor", () => {
    const none = {
      goal: 0,
      remaining: 0,
      remainingAverage: 0,
      missingTrophies: 0,
      share: 0,
    };
    expect(pushGoal(list)).toEqual(none);
    expect(pushGoal([])).toEqual(none);
  });
});

describe("thresholdBoundary", () => {
  const t = (...values: number[]) => values.map((trophies) => ({ trophies }));

  it("finds the switch in ascending and descending order", () => {
    expect(thresholdBoundary(t(1101, 1150, 1200, 1300), 1200)).toBe(2);
    expect(thresholdBoundary(t(1300, 1200, 1150, 1101), 1200)).toBe(2);
  });

  it("works for prestige thresholds, also when two share a row", () => {
    const sorted = t(0, 999, 1000, 1999, 2000);
    expect(thresholdBoundary(sorted, 1000)).toBe(2);
    expect(thresholdBoundary(sorted, 2000)).toBe(4);
    expect(thresholdBoundary(t(500, 2500), 1000)).toBe(1);
    expect(thresholdBoundary(t(500, 2500), 2000)).toBe(1);
  });

  it("is undefined when the groups are interleaved", () => {
    expect(thresholdBoundary(t(1101, 1300, 1150, 1200), 1200)).toBeUndefined();
  });

  it("is undefined when everyone is on the same side", () => {
    expect(thresholdBoundary(t(1101, 1150), 1200)).toBeUndefined();
    expect(thresholdBoundary([], 1200)).toBeUndefined();
  });
});

describe("dividerRows", () => {
  const t = (...values: number[]) => values.map((trophies) => ({ trophies }));

  it("places the goal and prestige lines before the first row past them", () => {
    const rows = dividerRows(
      t(404, 1150, 1200, 1300, 2001),
      1200,
      [1000, 2000],
    );
    expect(Object.fromEntries(rows)).toEqual({
      1: { goal: false, prestige: [{ level: 1, trophies: 1000 }] },
      2: { goal: true, prestige: [] },
      4: { goal: false, prestige: [{ level: 2, trophies: 2000 }] },
    });
  });

  it("puts lines with no brawler between them on one row", () => {
    const rows = dividerRows(t(3100, 2000, 404), 1100, [1000, 2000, 3000]);
    expect(rows.get(1)).toEqual({
      goal: false,
      prestige: [{ level: 3, trophies: 3000 }],
    });
    expect(rows.get(2)).toEqual({
      goal: true,
      prestige: [
        { level: 1, trophies: 1000 },
        { level: 2, trophies: 2000 },
      ],
    });
  });

  it("has no lines when the order mixes both sides, or without a goal", () => {
    expect(dividerRows(t(1300, 404, 2001, 1150), 1200, [1000, 2000]).size).toBe(
      0,
    );
    expect(dividerRows(t(404, 1300), 0, []).size).toBe(0);
  });
});
