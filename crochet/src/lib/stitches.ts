import type { Terminology } from "../types";

/**
 * Point-and-click step building: the stitch palette, a small token model for one step's
 * instructions, rendering to compact pattern text ("CH, 6(SC INC), SLST") and back, and the
 * stitch count arithmetic.
 *
 * The saved data stays plain text (Step.text); tokens only exist while editing.
 */

export type StitchDef = {
  key: string;
  /** Stitches of the previous round/row used. */
  consumes: number;
  /** Stitches made. */
  produces: number;
  title: string;
};

const CH: StitchDef = { key: "ch", consumes: 0, produces: 0, title: "chain" };
const INC: StitchDef = {
  key: "inc",
  consumes: 1,
  produces: 2,
  title: "increase: 2 stitches in one",
};
const DEC: StitchDef = {
  key: "dec",
  consumes: 2,
  produces: 1,
  title: "decrease: 2 stitches together",
};

const STITCHES: Record<Terminology, StitchDef[]> = {
  US: [
    CH,
    { key: "sl st", consumes: 1, produces: 1, title: "slip stitch" },
    { key: "sc", consumes: 1, produces: 1, title: "single crochet" },
    { key: "hdc", consumes: 1, produces: 1, title: "half double crochet" },
    { key: "dc", consumes: 1, produces: 1, title: "double crochet" },
    { key: "tr", consumes: 1, produces: 1, title: "treble crochet" },
    INC,
    DEC,
  ],
  UK: [
    CH,
    { key: "ss", consumes: 1, produces: 1, title: "slip stitch" },
    { key: "dc", consumes: 1, produces: 1, title: "double crochet" },
    { key: "htr", consumes: 1, produces: 1, title: "half treble" },
    { key: "tr", consumes: 1, produces: 1, title: "treble" },
    { key: "dtr", consumes: 1, produces: 1, title: "double treble" },
    INC,
    DEC,
  ],
};

export const stitchesFor = (t: Terminology) => STITCHES[t];

/** Words that are steps or parts of steps but not stitches. */
export const phrasesFor = (t: Terminology) => [
  t === "US" ? "sl st to join" : "ss to join",
  "turn",
  "change colour",
  "stuff",
  "fasten off",
];

export type Mod = "BLO" | "FLO";

export type StitchItem = {
  kind: "st";
  st: string;
  n: number;
  mod?: Mod;
  /** "sc around": repeat until the end of the round. */
  around?: boolean;
};
export type TextItem = { kind: "text"; text: string };
export type RepeatItem = {
  kind: "rep";
  items: (StitchItem | TextItem)[];
  times: number;
};
export type Item = StitchItem | TextItem | RepeatItem;

export type Instruction = {
  items: Item[];
  /** Worked into a magic ring ("6 sc in MR"). */
  inMR?: boolean;
};

/** "sl st" -> "SLST": stitch names are written in capitals without spaces. */
export const stitchName = (st: string) => st.replace(/\s+/g, "").toUpperCase();

function renderSimple(item: StitchItem | TextItem): string {
  if (item.kind === "text") return item.text;
  const base = item.mod
    ? `${stitchName(item.st)} ${item.mod}`
    : stitchName(item.st);
  if (item.around) return `${base} around`;
  return item.n === 1 ? base : `${item.n} ${base}`;
}

/** "6(SC INC)"; groups with free text keep commas so they can be read back. */
export function renderItem(item: Item): string {
  if (item.kind !== "rep") return renderSimple(item);
  const sep = item.items.some((i) => i.kind === "text") ? ", " : " ";
  return `${item.times}(${item.items.map(renderSimple).join(sep)})`;
}

/** Render step tokens as pattern text: "CH, 6(SC INC), SLST". */
export function renderInstruction(ins: Instruction): string {
  const parts = ins.items.map(renderItem);
  // The magic ring belongs to the first stitches: "6 SC in MR, SLST".
  if (ins.inMR) parts[0] = parts.length ? `${parts[0]} in MR` : "in MR";
  return parts.join(", ");
}

/** Split on commas that are not inside a *...* or (...) group. */
function splitTop(text: string): string[] {
  const parts: string[] = [];
  let star = false;
  let parens = 0;
  let cur = "";
  for (const c of text) {
    if (c === "*") star = !star;
    else if (c === "(") parens++;
    else if (c === ")") parens = Math.max(0, parens - 1);
    if (c === "," && !star && !parens) {
      parts.push(cur);
      cur = "";
    } else cur += c;
  }
  parts.push(cur);
  return parts.map((p) => p.trim()).filter(Boolean);
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Regex alternatives for the stitch names; "sl st" also matches "slst". */
function stitchKeys(t: Terminology) {
  const byCompact = new Map(
    stitchesFor(t).map((s) => [s.key.replace(/\s+/g, ""), s.key]),
  );
  const alternatives = stitchesFor(t)
    .map((s) => s.key)
    .sort((a, b) => b.length - a.length)
    .map((k) => escape(k).replace(/ /g, "\\s?"))
    .join("|");
  const keyOf = (m: string) =>
    byCompact.get(m.toLowerCase().replace(/\s+/g, "")) ?? m.toLowerCase();
  return { alternatives, keyOf };
}

function simpleParser(t: Terminology) {
  const { alternatives, keyOf } = stitchKeys(t);
  // "3 SC", "SC", "CH", "ch 3", "inc x6", "SC BLO", "sc in BLO around", "6 inc"
  const re = new RegExp(
    `^(?:(\\d+)\\s*)?(${alternatives})(?:\\s+(\\d+))?(?:\\s+(?:in\\s+)?(BLO|FLO))?(?:\\s*x\\s*(\\d+))?(\\s+around)?$`,
    "i",
  );
  return (part: string): StitchItem | TextItem => {
    const m = re.exec(part);
    if (!m) return { kind: "text", text: part };
    const counts = [m[1], m[3], m[5]].filter(Boolean).map(Number);
    if (counts.length > 1 || (m[6] && counts.length))
      return { kind: "text", text: part };
    const item: StitchItem = { kind: "st", st: keyOf(m[2]), n: counts[0] ?? 1 };
    if (m[4]) item.mod = m[4].toUpperCase() as Mod;
    if (m[6]) item.around = true;
    return item;
  };
}

/** The inside of a group: "SC INC", "2 SC INC" (spaces) or "sc, inc" (commas). */
function groupParser(t: Terminology) {
  const parseSimple = simpleParser(t);
  const { alternatives } = stitchKeys(t);
  const word = new RegExp(
    `(?:\\d+\\s*)?(?:${alternatives})(?:\\s+(?:BLO|FLO))?(?![a-z])`,
    "iy",
  );
  return (inner: string): (StitchItem | TextItem)[] => {
    if (inner.includes(",")) return splitTop(inner).map(parseSimple);
    const parts: string[] = [];
    let i = 0;
    const text = inner.trim();
    while (i < text.length) {
      if (text[i] === " ") {
        i++;
        continue;
      }
      word.lastIndex = i;
      const m = word.exec(text);
      if (!m) return [{ kind: "text", text }];
      parts.push(m[0]);
      i = word.lastIndex;
    }
    return parts.map(parseSimple);
  };
}

/** "6(SC INC)", "*sc, inc* x6" or "(sc, inc) x6" -> times and the inside. */
function readGroup(part: string) {
  const front = /^(\d+)\s*\((.+)\)$/.exec(part);
  if (front) return { times: Number(front[1]), inner: front[2] };
  const back =
    /^\*(.+)\*\s*x\s*(\d+)$/.exec(part) ?? /^\((.+)\)\s*x\s*(\d+)$/.exec(part);
  if (back) return { times: Number(back[2]), inner: back[1] };
  return undefined;
}

/** Read step text back into tokens. Unknown parts become text items, so this never fails. */
export function parseInstruction(text: string, t: Terminology): Instruction {
  let rest = text.trim();
  let inMR = false;
  const mr = /\s+in\s+(?:MR|magic ring)$/i.exec(rest);
  if (mr) {
    inMR = true;
    rest = rest.slice(0, mr.index);
  }
  const parts = splitTop(rest);
  const mrFirst = /\s+in\s+(?:a\s+)?(?:MR|magic ring)$/i.exec(parts[0] ?? "");
  if (mrFirst && parts.length > 1) {
    inMR = true;
    parts[0] = parts[0].slice(0, mrFirst.index);
  }
  const parseSimple = simpleParser(t);
  const parseGroup = groupParser(t);
  const items: Item[] = parts.map((part) => {
    const group = readGroup(part);
    if (group)
      return {
        kind: "rep",
        items: parseGroup(group.inner),
        times: group.times,
      };
    return parseSimple(part);
  });
  return inMR ? { items, inMR } : { items };
}

/**
 * Step text as it is shown: steps that contain stitches are rewritten in the compact
 * form ("CH, 6(SC INC), SLST"); anything else is shown as written.
 */
export function readableText(text: string, t: Terminology): string {
  const ins = parseInstruction(text, t);
  const hasStitch = ins.items.some((i) => i.kind !== "text");
  return hasStitch ? renderInstruction(ins) : text;
}

export type StitchCount = {
  consumed: number;
  /** undefined when it can't be known (e.g. "around" without a previous count). */
  produced?: number;
  /** Set when the step doesn't use exactly the previous round's stitches. */
  warning?: string;
};

/**
 * Count the stitches a step makes, given the previous step's count. Chains only count
 * as stitches in a foundation chain (no previous count). Returns undefined for steps
 * without stitches ("fasten off").
 */
export function countStitches(
  ins: Instruction,
  t: Terminology,
  prev: number | undefined,
): StitchCount | undefined {
  const defs = new Map(stitchesFor(t).map((d) => [d.key, d]));
  const foundation = prev === undefined;
  let consumed = 0;
  let produced = 0;
  let hasStitch = false;
  let around: StitchItem | undefined;

  const add = (item: StitchItem | TextItem, times: number) => {
    if (item.kind === "text") return;
    const def = defs.get(item.st);
    if (!def) return;
    hasStitch = true;
    if (item.around) {
      around = item;
      return;
    }
    if (def.key === "ch") {
      if (foundation) produced += item.n * times;
      return;
    }
    consumed += def.consumes * item.n * times;
    produced += def.produces * item.n * times;
  };

  // A single slip stitch at the end of a round joins it to its first stitch; it uses
  // no stitch of the previous round and adds none ("CH, 6(SC INC), SLST" = 18).
  const last = ins.items[ins.items.length - 1];
  const joins =
    ins.items.length > 1 &&
    last.kind === "st" &&
    defs.get(last.st)?.title === "slip stitch" &&
    last.n === 1 &&
    !last.around;
  const counted = joins ? ins.items.slice(0, -1) : ins.items;

  for (const item of counted) {
    if (item.kind === "rep") item.items.forEach((i) => add(i, item.times));
    else add(item, 1);
  }
  if (!hasStitch) return undefined;
  if (ins.inMR) consumed = 0;

  if (around) {
    const def = defs.get(around.st)!;
    if (prev === undefined || def.consumes === 0)
      return { consumed, produced: undefined };
    const n = Math.floor((prev - consumed) / def.consumes);
    if (n < 0)
      return {
        consumed,
        produced: undefined,
        warning: "Nothing left to work around",
      };
    consumed += n * def.consumes;
    produced += n * def.produces;
  }

  const result: StitchCount = { consumed, produced };
  if (!ins.inMR && prev !== undefined && consumed !== prev) {
    result.warning =
      consumed > prev
        ? `Uses ${consumed} stitches, but the previous step has only ${prev}`
        : `Uses ${consumed} of the ${prev} stitches from the previous step`;
  }
  return result;
}

/**
 * Replace "around" with the actual number when the previous count is known:
 * "inc around" after 6 stitches -> 6 INC. For display; the saved text keeps "around".
 */
export function expandAround(
  ins: Instruction,
  t: Terminology,
  prev: number | undefined,
): Instruction {
  if (prev === undefined) return ins;
  const i = ins.items.findIndex((it) => it.kind === "st" && it.around);
  if (i < 0) return ins;
  const before = countStitches(
    { ...ins, items: ins.items.filter((_, j) => j !== i) },
    t,
    prev,
  );
  const item = ins.items[i] as StitchItem;
  const def = stitchesFor(t).find((d) => d.key === item.st);
  if (!def || def.consumes === 0) return ins;
  const n = (prev - (before?.consumed ?? 0)) / def.consumes;
  if (!Number.isInteger(n) || n < 1) return ins;
  const items = [...ins.items];
  items[i] = { kind: "st", st: item.st, n, ...(item.mod && { mod: item.mod }) };
  return { ...ins, items };
}

/** Append a stitch click to an item list: repeated clicks on the same stitch add up. */
export function addStitch<T extends Item>(
  items: T[],
  st: string,
): (T | StitchItem)[] {
  const last = items[items.length - 1];
  if (last?.kind === "st" && last.st === st && !last.mod && !last.around) {
    return [...items.slice(0, -1), { ...last, n: last.n + 1 }];
  }
  return [...items, { kind: "st", st, n: 1 }];
}

/** Remove the last click: decrement a stitch count, or drop the last item. */
export function removeLast<T extends Item>(items: T[]): T[] {
  const last = items[items.length - 1];
  if (!last) return items;
  if (last.kind === "st" && last.n > 1 && !last.around) {
    return [...items.slice(0, -1), { ...last, n: last.n - 1 }];
  }
  return items.slice(0, -1);
}

/** Apply a modifier ("around", BLO, FLO) to the last stitch; toggles it. */
export function modifyLast<T extends Item>(
  items: T[],
  change: "around" | Mod,
): (T | StitchItem)[] {
  const last = items[items.length - 1];
  if (last?.kind !== "st") return items;
  const next: StitchItem = { ...last };
  if (change === "around") {
    if (next.around) delete next.around;
    else {
      next.around = true;
      next.n = 1;
    }
  } else if (next.mod === change) delete next.mod;
  else next.mod = change;
  return [...items.slice(0, -1), next];
}

/**
 * The label for a step: "R4", or "R4-8" when it is repeated over 5 rounds.
 * Rows keep the word: "Row 4", "Rows 4-8".
 */
export function makeLabel(
  kind: "Rnd" | "Row",
  from: number,
  rounds: number,
): string {
  if (kind === "Rnd")
    return rounds > 1 ? `R${from}-${from + rounds - 1}` : `R${from}`;
  return rounds > 1
    ? `${kind}s ${from}-${from + rounds - 1}`
    : `${kind} ${from}`;
}

/** Read a label back: kind, first number, number of rounds. */
export function readLabel(
  label: string | undefined,
): { kind: "Rnd" | "Row"; from: number; rounds: number } | undefined {
  const m = /^(rnds?|rounds?|rows?|r)\.?\s*(\d+)(?:\s*[-–]\s*(\d+))?$/i.exec(
    label?.trim() ?? "",
  );
  if (!m) return undefined;
  const from = Number(m[2]);
  const to = m[3] ? Number(m[3]) : from;
  return {
    kind: /^row/i.test(m[1]) ? "Row" : "Rnd",
    from,
    rounds: Math.max(1, to - from + 1),
  };
}
