import { describe, expect, it } from "vitest";
import { pushSuggestions, trophiesForWin, winsNeeded } from "./suggestions.ts";

describe("trophiesForWin", () => {
  it("adds one trophy per win of the streak, capped at +10", () => {
    expect(trophiesForWin(0)).toBe(10);
    expect(trophiesForWin(4)).toBe(14);
    expect(trophiesForWin(10)).toBe(20);
    expect(trophiesForWin(25)).toBe(20);
  });
});

describe("winsNeeded", () => {
  it("lets the streak grow with every win", () => {
    expect(winsNeeded(46, 0)).toBe(4); // 10 + 11 + 12 + 13 = 46
    expect(winsNeeded(47, 0)).toBe(5);
  });

  it("starts from the current streak and respects the cap", () => {
    expect(winsNeeded(99, 9)).toBe(5); // 19 + 20 + 20 + 20 + 20 = 99
    expect(winsNeeded(100, 9)).toBe(6);
  });

  it("is 0 when nothing is missing", () => {
    expect(winsNeeded(0, 3)).toBe(0);
  });
});

describe("pushSuggestions", () => {
  const brawler = (name: string, trophies: number, winStreak = 0) => ({
    name,
    trophies,
    winStreak,
  });
  const names = (list: ReturnType<typeof brawler>[], count?: number) =>
    pushSuggestions(list, count).map((s) => s.brawler.name);

  it("only considers brawlers from 1000 to 1999 trophies", () => {
    expect(
      names([
        brawler("below", 999),
        brawler("first", 1000),
        brawler("last", 1999),
        brawler("above", 2000),
      ]),
    ).toEqual(["last", "first"]);
  });

  it("ranks by wins, so a streak can beat a smaller gap", () => {
    // 60 missing without a streak: 6 wins; 65 missing on a streak of 10: 4 wins
    expect(
      names([brawler("closer", 1240), brawler("streak", 1235, 10)]),
    ).toEqual(["streak", "closer"]);
  });

  it("breaks ties by missing trophies", () => {
    expect(names([brawler("a", 1291), brawler("b", 1295)])).toEqual(["b", "a"]);
  });

  it("returns the goal, gap and wins of at most five brawlers", () => {
    const list = Array.from({ length: 7 }, (_, i) => brawler(`${i}`, 1954));
    const result = pushSuggestions(list);
    expect(result).toHaveLength(5);
    expect(result[0]).toMatchObject({ goal: 2000, missing: 46, wins: 4 });
  });
});
