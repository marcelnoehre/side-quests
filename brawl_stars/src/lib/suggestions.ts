import {
  MAX_STREAK_BONUS,
  PUSH_FLOOR,
  SUGGESTION_COUNT,
  WIN_TROPHIES,
} from "../config.ts";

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
  /** Trophies still missing to the goal. */
  missing: number;
  wins: number;
};

/**
 * The brawlers of the even push (see `pushGoal`) that need the fewest wins to reach its
 * goal. Brawlers already at the goal or below the push floor are left out. Ties go to the
 * brawler missing fewer trophies, then to the order of the input.
 */
export function pushSuggestions<
  T extends { trophies: number; winStreak: number },
>(
  brawlers: readonly T[],
  goal: number,
  count: number = SUGGESTION_COUNT,
): Suggestion<T>[] {
  return brawlers
    .filter(({ trophies }) => trophies >= PUSH_FLOOR && trophies < goal)
    .map((brawler) => {
      const missing = goal - brawler.trophies;
      return {
        brawler,
        missing,
        wins: winsNeeded(missing, brawler.winStreak),
      };
    })
    .sort((a, b) => a.wins - b.wins || a.missing - b.missing)
    .slice(0, count);
}
