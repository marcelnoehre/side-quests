import type { Terminology } from "../types";

/**
 * Standard crochet abbreviations, following the Craft Yarn Council list
 * (craftyarncouncil.com/standards/crochet-abbreviations) and the usual US/UK naming.
 * `dc`, `tr`, `dtr` mean different stitches in US and UK patterns, which is why
 * every project states its terminology.
 */
export type Abbreviation = {
  abbr: string;
  meaning: string;
  /** The same stitch in the other terminology, if it has a different name. */
  other?: string;
};

const common: Abbreviation[] = [
  { abbr: "ch", meaning: "chain" },
  { abbr: "ch-sp", meaning: "chain space" },
  { abbr: "st", meaning: "stitch" },
  { abbr: "sts", meaning: "stitches" },
  { abbr: "inc", meaning: "increase: 2 stitches in the same stitch" },
  { abbr: "dec", meaning: "decrease: work 2 stitches together" },
  { abbr: "MR", meaning: "magic ring (adjustable ring)" },
  { abbr: "rnd", meaning: "round" },
  { abbr: "rnds", meaning: "rounds" },
  { abbr: "rep", meaning: "repeat" },
  { abbr: "sp", meaning: "space" },
  { abbr: "tog", meaning: "together" },
  { abbr: "BLO", meaning: "back loop only" },
  { abbr: "FLO", meaning: "front loop only" },
  { abbr: "beg", meaning: "beginning" },
  { abbr: "lp", meaning: "loop" },
  { abbr: "lps", meaning: "loops" },
  { abbr: "rem", meaning: "remaining" },
  { abbr: "prev", meaning: "previous" },
  { abbr: "RS", meaning: "right side" },
  { abbr: "WS", meaning: "wrong side" },
  { abbr: "tch", meaning: "turning chain" },
  { abbr: "PM", meaning: "place marker" },
  { abbr: "SM", meaning: "slip marker" },
];

const us: Abbreviation[] = [
  { abbr: "sl st", meaning: "slip stitch", other: "UK ss" },
  { abbr: "sc", meaning: "single crochet", other: "UK dc" },
  { abbr: "hdc", meaning: "half double crochet", other: "UK htr" },
  { abbr: "dc", meaning: "double crochet", other: "UK tr" },
  { abbr: "tr", meaning: "treble crochet", other: "UK dtr" },
  { abbr: "dtr", meaning: "double treble crochet", other: "UK trtr" },
  {
    abbr: "sc2tog",
    meaning: "single crochet 2 together (decrease)",
    other: "UK dc2tog",
  },
  {
    abbr: "hdc2tog",
    meaning: "half double crochet 2 together",
    other: "UK htr2tog",
  },
  { abbr: "dc2tog", meaning: "double crochet 2 together", other: "UK tr2tog" },
  { abbr: "FPdc", meaning: "front post double crochet", other: "UK FPtr" },
  { abbr: "BPdc", meaning: "back post double crochet", other: "UK BPtr" },
  { abbr: "yo", meaning: "yarn over", other: "UK yoh" },
  { abbr: "sk", meaning: "skip", other: "UK miss" },
];

const uk: Abbreviation[] = [
  { abbr: "ss", meaning: "slip stitch", other: "US sl st" },
  { abbr: "dc", meaning: "double crochet", other: "US sc" },
  { abbr: "htr", meaning: "half treble", other: "US hdc" },
  { abbr: "tr", meaning: "treble", other: "US dc" },
  { abbr: "dtr", meaning: "double treble", other: "US tr" },
  { abbr: "trtr", meaning: "triple treble", other: "US dtr" },
  {
    abbr: "dc2tog",
    meaning: "double crochet 2 together (decrease)",
    other: "US sc2tog",
  },
  { abbr: "htr2tog", meaning: "half treble 2 together", other: "US hdc2tog" },
  { abbr: "tr2tog", meaning: "treble 2 together", other: "US dc2tog" },
  { abbr: "FPtr", meaning: "front post treble", other: "US FPdc" },
  { abbr: "BPtr", meaning: "back post treble", other: "US BPdc" },
  { abbr: "yoh", meaning: "yarn over hook", other: "US yo" },
  { abbr: "miss", meaning: "skip a stitch", other: "US sk" },
];

export function abbreviationsFor(terminology: Terminology): Abbreviation[] {
  return [...(terminology === "US" ? us : uk), ...common];
}

export const describeAbbr = (a: Abbreviation) =>
  `${a.meaning}${a.other ? ` (${a.other})` : ""}`;

export type Token = { text: string; abbr?: Abbreviation };

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const compact = (s: string) => s.toLowerCase().replace(/\s+/g, "");

const patterns = new Map<
  Terminology,
  { re: RegExp; byKey: Map<string, Abbreviation> }
>();

function patternFor(terminology: Terminology) {
  let entry = patterns.get(terminology);
  if (!entry) {
    const list = abbreviationsFor(terminology);
    // Keyed without spaces, so the compact "SLST" finds "sl st".
    const byKey = new Map(list.map((a) => [compact(a.abbr), a]));
    const alternatives = list
      .map((a) => a.abbr.toLowerCase())
      .sort((a, b) => b.length - a.length)
      .map((k) => escape(k).replace(/ /g, "\\s?"));
    // Not preceded by a letter (digits are fine: "6sc", "2tog"), not followed by a letter.
    const re = new RegExp(
      `(?<![A-Za-z])(${alternatives.join("|")})(?![A-Za-z])`,
      "gi",
    );
    entry = { re, byKey };
    patterns.set(terminology, entry);
  }
  return entry;
}

/** Split step text into plain text and known abbreviations, for tooltips. */
export function tokenize(text: string, terminology: Terminology): Token[] {
  const { re, byKey } = patternFor(terminology);
  const tokens: Token[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const i = m.index ?? 0;
    if (i > last) tokens.push({ text: text.slice(last, i) });
    tokens.push({ text: m[0], abbr: byKey.get(compact(m[0])) });
    last = i + m[0].length;
  }
  if (last < text.length) tokens.push({ text: text.slice(last) });
  return tokens;
}

/** Abbreviations that appear anywhere in the given texts, in list order. */
export function usedAbbreviations(
  texts: string[],
  terminology: Terminology,
): Abbreviation[] {
  const used = new Set<Abbreviation>();
  for (const t of texts)
    for (const tok of tokenize(t, terminology))
      if (tok.abbr) used.add(tok.abbr);
  return abbreviationsFor(terminology).filter((a) => used.has(a));
}
