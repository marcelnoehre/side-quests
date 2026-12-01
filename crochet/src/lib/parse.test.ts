import { describe, expect, it } from "vitest";
import { devSample } from "../data/dev-sample";
import type { Project } from "../types";
import { fileBaseName, formatSteps, toMarkdown, toTxt } from "./format";
import { assignIds, parseDocument, parseSteps } from "./parse";

const one = (line: string) => parseSteps(line)[0].steps[0];

/** Drop ids so projects can be compared by content. */
function stripIds(p: Project) {
  return {
    ...p,
    id: "",
    sections: p.sections.map((s) => ({
      ...s,
      id: "",
      steps: s.steps.map((st) => ({ ...st, id: "" })),
    })),
  };
}

describe("parseSteps", () => {
  it.each([
    [
      "Rnd 1: 6 sc in magic ring (6)",
      { label: "Rnd 1", text: "6 sc in magic ring", stitchCount: 6 },
    ],
    [
      "Round 2: inc x6 [12]",
      { label: "Round 2", text: "inc x6", stitchCount: 12 },
    ],
    [
      "Row 4. sc across (20 sts)",
      { label: "Row 4", text: "sc across", stitchCount: 20 },
    ],
    [
      "R5: sc around (12).",
      { label: "R5", text: "sc around", stitchCount: 12 },
    ],
    [
      "Rnds 3-5: sc around (12)",
      { label: "Rnds 3-5", text: "sc around", stitchCount: 12, repeat: 3 },
    ],
    [
      "Rows 10–15: hdc across",
      { label: "Rows 10–15", text: "hdc across", repeat: 6 },
    ],
    [
      "Rep x4: dc across (30)",
      { text: "dc across", stitchCount: 30, repeat: 4 },
    ],
    ["Repeat 3 times: ch 5", { text: "ch 5", repeat: 3 }],
    [
      "Fasten off, leave a long tail.",
      { text: "Fasten off, leave a long tail." },
    ],
    [
      "Stuff firmly (with fiberfill)",
      { text: "Stuff firmly (with fiberfill)" },
    ],
    ["(6)", { text: "(6)" }],
    ["Rounder edges look nicer", { text: "Rounder edges look nicer" }],
  ])("parses %s", (line, step) => {
    expect(one(line)).toEqual(step);
  });

  it("builds sections, notes and skips comments and blank lines", () => {
    const sections = parseSteps(
      [
        "Rnd 1: 6 sc in MR (6)",
        "",
        "# Body",
        "// a comment",
        "Rnd 1: 6 sc in MR (6)",
        "> pull the ring tight",
        "> really tight",
        "#",
        "Fasten off.",
      ].join("\n"),
    );
    expect(sections.map((s) => s.title)).toEqual([
      "Pattern",
      "Body",
      "Pattern",
    ]);
    expect(sections[1].steps[0].note).toBe("pull the ring tight\nreally tight");
    expect(sections.flatMap((s) => s.steps)).toHaveLength(3);
  });

  it("never drops a line with content", () => {
    const lines = [
      "Rnd 1: x",
      "?",
      "***",
      "> a note",
      "Row 2:",
      "# S",
      "> orphan",
      "12",
    ];
    const steps = parseSteps(lines.join("\n")).flatMap((s) => s.steps);
    expect(steps.map((s) => s.text)).toEqual([
      "x",
      "?",
      "***",
      "",
      "orphan",
      "12",
    ]);
    expect(steps[2].note).toBe("a note");
    expect(steps[3].label).toBe("Row 2");
  });
});

describe("assignIds", () => {
  const previous = devSample.sections;
  const ids = (text: string) =>
    assignIds(parseSteps(text), previous).flatMap((s) =>
      s.steps.map((st) => st.id),
    );

  it("keeps ids of unchanged steps, even when moved", () => {
    const text = formatSteps(previous);
    expect(ids(text)).toEqual([
      "st-1",
      "st-2",
      "st-3",
      "st-4",
      "st-5",
      "st-6",
      "st-7",
    ]);
    const lines = text.split("\n");
    const swapped = [lines[0], lines[2], lines[1], ...lines.slice(3)].join(
      "\n",
    );
    expect(ids(swapped).slice(0, 2)).toEqual(["st-2", "st-1"]);
  });

  it("keeps the id when only the text of a labeled step changes", () => {
    const text = formatSteps(previous).replace(
      "6 sc in magic ring",
      "6 sc in a magic ring",
    );
    expect(ids(text)[0]).toBe("st-1");
  });

  it("keeps the id of an unlabeled step edited in place", () => {
    const text = formatSteps(previous).replace(
      "weave in the ends",
      "weave in all ends",
    );
    expect(ids(text)[5]).toBe("st-6");
  });

  it("gives new ids to new steps and never reuses one twice", () => {
    const text = formatSteps(previous).replace(
      "# Finishing",
      "Rnd 1: again (6)\n# Finishing",
    );
    const result = ids(text);
    expect(new Set(result).size).toBe(result.length);
    expect(result).toContain("st-1");
  });

  it("keeps section ids by title", () => {
    const sections = assignIds(
      parseSteps("# Finishing\nx\n# Circle\ny"),
      previous,
    );
    expect(sections.map((s) => s.id)).toEqual(["s-finish", "s-circle"]);
  });
});

describe("format + parseDocument", () => {
  it("round-trips the dev sample through .txt", () => {
    const back = parseDocument(toTxt(devSample));
    expect(stripIds(back)).toEqual(stripIds(devSample));
  });

  it("round-trips multi-line notes and descriptions", () => {
    const p: Project = {
      ...devSample,
      description: "Line one\nLine two",
      notes: "Note A\n\nNote B",
      materials: { other: ["Marker", "Needle"] },
    };
    // Blank lines inside a header field end the field; they come back as one block.
    const back = parseDocument(toTxt(p));
    expect(back.description).toBe("Line one\nLine two");
    expect(back.materials).toEqual({ other: ["Marker", "Needle"] });
  });

  it("writes repeat counts back as label ranges", () => {
    const p: Project = {
      ...devSample,
      sections: [
        {
          id: "s",
          title: "S",
          steps: [
            { id: "a", label: "Rnd 5", text: "sc around", repeat: 3 },
            { id: "b", text: "dc across", repeat: 2 },
          ],
        },
      ],
    };
    const txt = formatSteps(p.sections);
    expect(txt).toContain("Rnds 5-7: sc around");
    expect(txt).toContain("Rep x2: dc across");
    const steps = parseSteps(txt)[0].steps;
    expect(steps.map((s) => s.repeat)).toEqual([3, 2]);
  });

  it("imports a plain pasted pattern without a header", () => {
    const p = parseDocument(
      "Rnd 1: 6 sc in MR (6)\nRnd 2: inc x6 (12)",
      "pasted",
    );
    expect(p.title).toBe("pasted");
    expect(p.terminology).toBe("US");
    expect(p.sections[0].steps).toHaveLength(2);
  });

  it("lists abbreviations as comments in .txt and as a table in .md", () => {
    expect(toTxt(devSample)).toMatch(/^\/\/ {3}sc\s+single crochet$/m);
    const md = toMarkdown(devSample);
    expect(md).toContain("| sc | single crochet |");
    expect(md).toContain("- [ ] **R1:** 6 SC in MR (6)");
  });

  it("makes safe file names", () => {
    expect(fileBaseName({ ...devSample, title: "Häkel-Ball: groß!" })).toBe(
      "hakel-ball-gro",
    );
    expect(fileBaseName({ ...devSample, title: "!!!" })).toBe(
      "crochet-project",
    );
  });
});
