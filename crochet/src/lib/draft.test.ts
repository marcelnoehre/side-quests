import { describe, expect, it } from "vitest";
import { devSample } from "../data/dev-sample";
import { blankProject, cleanProject, draftFrom, isDraft } from "./draft";
import { isProject } from "./validate";

describe("draft", () => {
  it("cleans empty form fields", () => {
    const p = cleanProject({
      ...devSample,
      title: "  Ball ",
      description: "  ",
      gauge: "",
      materials: { yarn: " ", hook: "", other: ["", " Needle ", ""] },
    });
    expect(p.title).toBe("Ball");
    expect(p.description).toBeUndefined();
    expect(p.gauge).toBeUndefined();
    expect(p.materials).toEqual({ other: ["Needle"] });
    expect(
      cleanProject({ ...devSample, materials: { other: [""] } }).materials,
    ).toBeUndefined();
    expect(isProject(p)).toBe(true);
  });

  it("keeps a clean project unchanged", () => {
    expect(cleanProject(devSample)).toEqual(devSample);
  });

  it("builds valid drafts", () => {
    expect(isDraft(draftFrom(devSample))).toBe(true);
    expect(isDraft(draftFrom(blankProject()))).toBe(true);
    expect(blankProject().terminology).toBe("US");
    expect(isDraft({ project: devSample })).toBe(false);
  });
});

describe("blank project", () => {
  it("has no steps text, so a new project isn't dirty or treated as pasted", () => {
    expect(draftFrom(blankProject()).stepsText).toBe("");
  });
});
