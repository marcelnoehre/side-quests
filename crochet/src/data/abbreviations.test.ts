import { describe, expect, it } from "vitest";
import { abbreviationsFor, tokenize, usedAbbreviations } from "./abbreviations";

const marked = (text: string, t: "US" | "UK" = "US") =>
  tokenize(text, t)
    .filter((tok) => tok.abbr)
    .map((tok) => tok.text);

describe("abbreviations", () => {
  it("has no duplicate abbreviations per terminology", () => {
    for (const t of ["US", "UK"] as const) {
      const keys = abbreviationsFor(t).map((a) => a.abbr.toLowerCase());
      expect(new Set(keys).size).toBe(keys.length);
    }
  });

  it("finds abbreviations as whole words, longest first", () => {
    expect(marked("ch 1, *sc, inc* x6, sl st to join")).toEqual([
      "ch",
      "sc",
      "inc",
      "sl st",
    ]);
    expect(marked("sc2tog, 6sc in MR")).toEqual(["sc2tog", "sc", "MR"]);
    expect(marked("increase in each stitch, scale")).toEqual([]);
    expect(marked("CH, 6(SC INC), SLST")).toEqual(["CH", "SC", "INC", "SLST"]);
    expect(tokenize("SLST", "US")[0].abbr?.meaning).toBe("slip stitch");
  });

  it("keeps the text intact", () => {
    const text = "ch 1, *2 sc, inc* x6 (24)";
    expect(
      tokenize(text, "US")
        .map((t) => t.text)
        .join(""),
    ).toBe(text);
  });

  it("uses the project's terminology", () => {
    expect(tokenize("dc", "US")[0].abbr?.meaning).toBe("double crochet");
    expect(tokenize("dc", "UK")[0].abbr?.other).toBe("US sc");
    expect(marked("htr", "US")).toEqual([]);
  });

  it("lists used abbreviations", () => {
    expect(
      usedAbbreviations(["6 sc in MR", "inc x6"], "US").map((a) => a.abbr),
    ).toEqual(["sc", "inc", "MR"]);
  });
});
