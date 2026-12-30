import {
  MAX_STREAK_BONUS,
  SUGGESTION_COUNT,
  SUGGESTION_RANGE,
  WIN_TROPHIES,
} from "../config.ts";
import { stepGoal, stepIndex } from "./buckets.ts";

/** Trophies for the next win when the last `winStreak` games were won. */
export function trophiesForWin(winStreak: number): number {
  return WIN_TROPHIES + Math.min(Math.max(0, winStreak), MAX_STREAK_BONUS);
}

/**
 * Wins in a row needed to gain `missing` trophies, starting from the current win streak.
 * The streak grows with every win, so later wins are worth more.
 */
export function winsNeeded(missing: number, winStreak: number): number {
  let wins = 0;
  for (let gained = 0; gained < missing; wins++) {
    gained += trophiesForWin(winStreak + wins);
  }
  return wins;
}

export type Suggestion<T> = {
  brawler: T;
  /** The next step, e.g. 1300 for a brawler at 1254. */
  goal: number;
  missing: number;
  wins: number;
};

/**
 * The first-prestige brawlers that need the fewest wins to reach their next step. Ties go
 * to the brawler missing fewer trophies, then to the order of the input.
 */
export function pushSuggestions<
  T extends { trophies: number; winStreak: number },
>(brawlers: readonly T[], count: number = SUGGESTION_COUNT): Suggestion<T>[] {
  return brawlers
    .filter(
      ({ trophies }) =>
        trophies >= SUGGESTION_RANGE.from && trophies < SUGGESTION_RANGE.to,
    )
    .map((brawler) => {
      const goal = stepGoal(stepIndex(brawler.trophies));
      const missing = goal - brawler.trophies;
      return {
        brawler,
        goal,
        missing,
        wins: winsNeeded(missing, brawler.winStreak),
      };
    })
    .sort((a, b) => a.wins - b.wins || a.missing - b.missing)
    .slice(0, count);
}
