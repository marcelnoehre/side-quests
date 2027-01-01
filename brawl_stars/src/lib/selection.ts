import { STORAGE_PREFIX } from "../config.ts";
import { BRAWLER_CLASSES } from "../data/brawlerClasses.ts";

export const BRAWLER_CLASS_NAMES = [
  "damage",
  "tank",
  "assassin",
  "marksman",
  "artillery",
  "controller",
  "support",
] as const;

export type BrawlerClass = (typeof BRAWLER_CLASS_NAMES)[number];

export const CLASS_LABELS: Record<BrawlerClass, string> = {
  damage: "Damage Dealers",
  tank: "Tanks",
  assassin: "Assassins",
  marksman: "Marksmen",
  artillery: "Throwers",
  controller: "Controllers",
  support: "Supports",
};

export const SELECTION_MODES = [
  "all",
  ...BRAWLER_CLASS_NAMES,
  "custom",
] as const;

export type SelectionMode = (typeof SELECTION_MODES)[number];

/** Which brawlers the goal of the even push is computed for. */
export type GoalSelection = {
  mode: SelectionMode;
  /** Brawler ids of the custom selection, kept while another mode is active. */
  custom: readonly number[];
};

export const DEFAULT_SELECTION: GoalSelection = { mode: "all", custom: [] };

type HasId = { id: number };

/** The class of a brawler, undefined for brawlers newer than the class list. */
export function brawlerClass(id: number): BrawlerClass | undefined {
  return BRAWLER_CLASSES[id];
}

/** The brawlers that are part of the selection, in their original order. */
export function selectBrawlers<T extends HasId>(
  brawlers: readonly T[],
  { mode, custom }: GoalSelection,
): T[] {
  if (mode === "all") return [...brawlers];
  if (mode === "custom") {
    const ids = new Set(custom);
    return brawlers.filter((b) => ids.has(b.id));
  }
  return brawlers.filter((b) => brawlerClass(b.id) === mode);
}

/**
 * Switch to another mode. The first switch to "custom" starts from the brawlers that are
 * selected at that moment, so a class can be used as a starting point.
 */
export function switchMode(
  selection: GoalSelection,
  mode: SelectionMode,
  brawlers: readonly HasId[],
): GoalSelection {
  const custom =
    mode === "custom" && selection.custom.length === 0
      ? selectBrawlers(brawlers, selection).map((b) => b.id)
      : selection.custom;
  return { mode, custom };
}

function isGoalSelection(value: unknown): value is GoalSelection {
  if (typeof value !== "object" || value === null) return false;
  const { mode, custom } = value as Record<string, unknown>;
  return (
    SELECTION_MODES.some((m) => m === mode) &&
    Array.isArray(custom) &&
    custom.every((id) => Number.isInteger(id))
  );
}

const STORAGE_KEY = `${STORAGE_PREFIX}goal-selection`;

/** The stored selection, or the default when nothing valid is stored. Never throws. */
export function loadSelection(): GoalSelection {
  try {
    const raw = globalThis.localStorage.getItem(STORAGE_KEY);
    const value: unknown = raw === null ? undefined : JSON.parse(raw);
    return isGoalSelection(value) ? value : DEFAULT_SELECTION;
  } catch {
    return DEFAULT_SELECTION;
  }
}

/** Remember the selection for the next visit. Does nothing when storage is unavailable. */
export function saveSelection(selection: GoalSelection): void {
  try {
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // Private mode or full storage: the selection just isn't remembered.
  }
}
