/** The one player this app is about. There is no UI to change it. */
export const PLAYER_TAG = "#2QPU0PV9C";

/** Width of one grid column in trophies. */
export const STEP = 100;

/** The grid never shows fewer columns than this. */
export const MIN_COLUMNS = 10;

/**
 * Prestige badge from the Brawlify CDN (`prestiges/regular`, no tier number), shown next
 * to the player's total prestige level.
 */
export const PRESTIGE_ICON_URL =
  "https://cdn.brawlify.com/prestiges/regular/5.png";

/** Trophy counts where a new prestige level starts; the grid draws a separator at each. */
export const PRESTIGE_THRESHOLDS = [1000, 2000, 3000];

/**
 * The even push (goal, to-go average, trophies to go) only counts brawlers with at least
 * this many trophies, so freshly unlocked brawlers don't pull the goal down.
 */
export const PUSH_FLOOR = 1000;
