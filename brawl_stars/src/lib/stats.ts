import { PRESTIGE_THRESHOLDS, PUSH_FLOOR } from "../config.ts";
import { stepGoal, stepIndex } from "./buckets.ts";

type HasTrophies = { trophies: number };

/** Median trophies; for an even count the lower of the two middle values. */
export function medianTrophies(brawlers: readonly HasTrophies[]): number {
  if (brawlers.length === 0) return 0;
  const sorted = brawlers.map((b) => b.trophies).sort((a, b) => a - b);
  return sorted[Math.floor((sorted.length - 1) / 2)];
}

/** Mean trophies per brawler, rounded to a whole number. */
export function averageTrophies(brawlers: readonly HasTrophies[]): number {
  if (brawlers.length === 0) return 0;
  const total = brawlers.reduce((sum, b) => sum + b.trophies, 0);
  return Math.round(total / brawlers.length);
}

/** The brawler with the fewest trophies (first one wins ties). */
export function lowest<T extends HasTrophies>(
  brawlers: readonly T[],
): T | undefined {
  return brawlers.reduce<T | undefined>(
    (min, b) => (min === undefined || b.trophies < min.trophies ? b : min),
    undefined,
  );
}

/** How many brawlers currently sit in each step, lowest step first; empty steps omitted. */
export function stepCounts(
  brawlers: readonly HasTrophies[],
): Array<{ step: number; count: number }> {
  const counts = new Map<number, number>();
  for (const b of brawlers) {
    const step = stepIndex(b.trophies);
    counts.set(step, (counts.get(step) ?? 0) + 1);
  }
  return [...counts]
    .map(([step, count]) => ({ step, count }))
    .sort((a, b) => a.step - b.step);
}

/**
 * The current goal of the even push: the next step for the lowest brawler, e.g. 1200 when
 * the lowest brawler is at 1101. Only brawlers with at least `floor` trophies take part.
 * `remaining` is how many of them are still below the goal, `remainingAverage` their
 * average trophies (the "to-go average") and `missingTrophies` how many trophies they need
 * in total to all reach the goal, `share` the fraction of them already at or above it (e.g.
 * 0.94 for "94% at 1200+"). All zero when no brawler reaches the floor.
 */
export type PushGoal = {
  goal: number;
  remaining: number;
  remainingAverage: number;
  missingTrophies: number;
  share: number;
};

export function pushGoal(
  brawlers: readonly HasTrophies[],
  floor: number = PUSH_FLOOR,
): PushGoal {
  const pushing = brawlers.filter((b) => b.trophies >= floor);
  const low = lowest(pushing);
  if (!low) {
    return {
      goal: 0,
      remaining: 0,
      remainingAverage: 0,
      missingTrophies: 0,
      share: 0,
    };
  }
  const goal = stepGoal(stepIndex(low.trophies));
  const below = pushing.filter((b) => b.trophies < goal);
  return {
    goal,
    remaining: below.length,
    remainingAverage: averageTrophies(below),
    missingTrophies: below.reduce((sum, b) => sum + goal - b.trophies, 0),
    share: (pushing.length - below.length) / pushing.length,
  };
}

/**
 * Index of the row before which a separator at `threshold` trophies belongs (the push goal
 * or a prestige level): the single place in an ordered list where brawlers switch between
 * below the threshold and at or above it. Undefined when the two groups are interleaved
 * (e.g. sorted by name) or one of them is empty.
 */
export function thresholdBoundary(
  brawlers: readonly HasTrophies[],
  threshold: number,
): number | undefined {
  let boundary: number | undefined;
  for (let i = 1; i < brawlers.length; i++) {
    const before = brawlers[i - 1].trophies >= threshold;
    const after = brawlers[i].trophies >= threshold;
    if (before !== after) {
      if (boundary !== undefined) return undefined;
      boundary = i;
    }
  }
  return boundary;
}

/** A separator line before a row: the push goal, one or more prestige levels, or both. */
export type Divider = {
  goal: boolean;
  prestige: Array<{ level: number; trophies: number }>;
};

/**
 * The separator lines of an ordered list, keyed by the index of the row they go before:
 * the push goal (skipped when 0) and each prestige level, where level n starts at
 * `thresholds[n - 1]`. A line is left out when the order mixes the brawlers on either
 * side of it (see `thresholdBoundary`). Lines share a row when no brawler sits between.
 */
export function dividerRows(
  brawlers: readonly HasTrophies[],
  goal: number,
  thresholds: readonly number[] = PRESTIGE_THRESHOLDS,
): Map<number, Divider> {
  const rows = new Map<number, Divider>();
  const at = (index: number) => {
    let divider = rows.get(index);
    if (!divider) {
      divider = { goal: false, prestige: [] };
      rows.set(index, divider);
    }
    return divider;
  };
  thresholds.forEach((trophies, i) => {
    const index = thresholdBoundary(brawlers, trophies);
    if (index !== undefined)
      at(index).prestige.push({ level: i + 1, trophies });
  });
  const goalIndex = goal > 0 ? thresholdBoundary(brawlers, goal) : undefined;
  if (goalIndex !== undefined) at(goalIndex).goal = true;
  return rows;
}
