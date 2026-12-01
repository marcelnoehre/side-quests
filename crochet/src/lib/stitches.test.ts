import { describe, expect, it } from "vitest";
import {
  addStitch,
  countStitches,
  makeLabel,
  modifyLast,
  parseInstruction,
  readLabel,
  removeLast,
  readableText,
  renderInstruction,
} from "./stitches";
import type { Instruction, StitchItem } from "./stitches";

const clicks = (...sts: string[]) =>
  sts.reduce<StitchItem[]>((items, st) => addStitch(items, st), []);
const count = (text: string, prev?: number, t: "US" | "UK" = "US") =>
  countStitches(parseInstruction(text, t), t, prev);

describe("building by clicks", () => {
  it("adds up repeated clicks", () => {
    expect(renderInstruction({ items: clicks("sc", "sc", "inc") })).toBe(
      "2 SC, INC",
    );
    expect(renderInstruction({ items: clicks("inc", "inc", "inc") })).toBe(
      "3 INC",
    );
    expect(renderInstruction({ items: clicks("ch", "ch", "ch") })).toBe("3 CH");
  });

  it("removes the last click", () => {
    expect(removeLast(clicks("sc", "sc"))).toEqual(clicks("sc"));
    expect(removeLast(clicks("sc", "inc"))).toEqual(clicks("sc"));
    expect(removeLast([])).toEqual([]);
  });

  it("applies modifiers to the last stitch", () => {
    let items = modifyLast(clicks("sc"), "BLO");
    items = modifyLast(items, "around");
    expect(renderInstruction({ items })).toBe("SC BLO around");
    // A new click after a modified stitch starts a new item.
    expect(
      renderInstruction({
        items: addStitch(modifyLast(clicks("sc"), "FLO"), "sc"),
      }),
    ).toBe("SC FLO, SC");
  });

  it("renders groups and magic rings", () => {
    const ins: Instruction = {
      items: [
        { kind: "st", st: "ch", n: 1 },
        { kind: "rep", items: clicks("sc", "inc"), times: 6 },
        { kind: "st", st: "sl st", n: 1 },
      ],
    };
    expect(renderInstruction(ins)).toBe("CH, 6(SC INC), SLST");
    expect(
      renderInstruction({ items: clicks(...Array(6).fill("sc")), inMR: true }),
    ).toBe("6 SC in MR");
  });
});

describe("parseInstruction", () => {
  it.each([
    "6 SC in MR",
    "6 INC",
    "6(SC INC)",
    "CH, 6(2 SC INC), sl st to join",
    "CH, 6(SC INC), SLST",
    "SC BLO around",
    "3 CH, 2 DC, 3(2 CH 3 DC)",
    "2(SC, sl st to join)",
    "fasten off",
    "6 DEC, stuff",
  ])("round-trips %s", (text) => {
    expect(renderInstruction(parseInstruction(text, "US"))).toBe(text);
  });

  it("reads other common forms", () => {
    const read = (text: string) =>
      renderInstruction(parseInstruction(text, "US"));
    expect(read("inc x6")).toBe("6 INC");
    expect(read("sc 3")).toBe("3 SC");
    expect(read("ch 1, *sc, inc* x6, sl st")).toBe("CH, 6(SC INC), SLST");
    expect(read("(sc, inc) x6")).toBe("6(SC INC)");
    expect(read("sc in BLO around")).toBe("SC BLO around");
    expect(read("6 sc in magic ring")).toBe("6 SC in MR");
  });

  it("keeps unknown parts as text", () => {
    expect(parseInstruction("2 sc into the next ch-sp", "US").items).toEqual([
      { kind: "text", text: "2 sc into the next ch-sp" },
    ]);
  });

  it("uses the terminology's stitch names", () => {
    expect(parseInstruction("htr", "UK").items[0]).toEqual({
      kind: "st",
      st: "htr",
      n: 1,
    });
    expect(parseInstruction("htr", "US").items[0].kind).toBe("text");
  });
});

describe("readableText", () => {
  it("rewrites steps with stitches and leaves other text alone", () => {
    expect(readableText("ch 1, *sc, inc* x6, sl st", "US")).toBe(
      "CH, 6(SC INC), SLST",
    );
    expect(readableText("Fasten off, leave a long tail.", "US")).toBe(
      "Fasten off, leave a long tail.",
    );
    expect(readableText("*dc, inc* x6", "UK")).toBe("6(DC INC)");
  });
});

describe("countStitches", () => {
  it("counts the compact form", () => {
    expect(count("CH, 6(SC INC), SLST", 12)).toEqual({
      consumed: 12,
      produced: 18,
    });
    expect(count("6(SC INC), sl st to join", 12)?.produced).toBe(18);
    // A slip stitch that isn't the join still counts.
    expect(count("2 SLST, 10 SC", 12)?.produced).toBe(12);
    expect(count("6(SC INC)", 12)).toEqual({ consumed: 12, produced: 18 });
  });

  it("counts amigurumi rounds", () => {
    expect(count("6 sc in MR")?.produced).toBe(6);
    expect(count("inc x6", 6)).toEqual({ consumed: 6, produced: 12 });
    expect(count("*sc, inc* x6", 12)).toEqual({ consumed: 12, produced: 18 });
    expect(count("*sc, dec* x6", 18)).toEqual({ consumed: 18, produced: 12 });
    expect(count("sc in BLO around", 24)).toEqual({
      consumed: 24,
      produced: 24,
    });
    expect(count("6 sc, inc around", 12)).toEqual({
      consumed: 12,
      produced: 18,
    });
  });

  it("counts foundation chains but not turning chains", () => {
    expect(count("ch 20")?.produced).toBe(20);
    expect(count("ch 1, 20 sc, turn", 20)).toEqual({
      consumed: 20,
      produced: 20,
    });
  });

  it("works in UK terms", () => {
    expect(count("*dc, inc* x6", 12, "UK")?.produced).toBe(18);
  });

  it("warns when the previous round's stitches don't add up", () => {
    expect(count("*sc, inc* x5", 18)?.warning).toBe(
      "Uses 10 of the 18 stitches from the previous step",
    );
    expect(count("*sc, inc* x6", 6)?.warning).toMatch(/only 6/);
  });

  it("has no count for steps without stitches", () => {
    expect(count("fasten off, stuff")).toBeUndefined();
  });

  it("can't count 'around' without a previous count", () => {
    expect(count("sc around")?.produced).toBeUndefined();
  });
});

describe("labels", () => {
  it("makes and reads labels", () => {
    expect(makeLabel("Rnd", 4, 1)).toBe("R4");
    expect(makeLabel("Rnd", 4, 5)).toBe("R4-8");
    expect(readLabel("R4-8")).toEqual({ kind: "Rnd", from: 4, rounds: 5 });
    expect(makeLabel("Row", 4, 5)).toBe("Rows 4-8");
    expect(readLabel("Rnds 4-8")).toEqual({ kind: "Rnd", from: 4, rounds: 5 });
    expect(readLabel("Row 2")).toEqual({ kind: "Row", from: 2, rounds: 1 });
    expect(readLabel("Petal 1")).toBeUndefined();
    expect(readLabel(undefined)).toBeUndefined();
  });
});
