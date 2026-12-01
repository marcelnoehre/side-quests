import { describe, expect, it } from "vitest";
import { devSample } from "../data/dev-sample";
import { isProgress, isProject, projectProblems } from "./validate";

describe("validate", () => {
  it("accepts a valid project", () => {
    expect(isProject(devSample)).toBe(true);
    expect(projectProblems(devSample)).toEqual([]);
  });

  it("rejects wrong shapes", () => {
    expect(isProject({ ...devSample, schemaVersion: 2 })).toBe(false);
    expect(isProject({ ...devSample, terminology: "DE" })).toBe(false);
    expect(isProject({ ...devSample, difficulty: "insane" })).toBe(false);
    expect(
      isProject({
        ...devSample,
        sections: [{ id: "s", title: "x", steps: [{ id: "a" }] }],
      }),
    ).toBe(false);
    expect(
      isProject({
        ...devSample,
        sections: [
          { id: "s", title: "x", steps: [{ id: "a", text: "x", repeat: 0 }] },
        ],
      }),
    ).toBe(false);
    expect(isProject(null)).toBe(false);
  });

  it("reports duplicate ids and empty projects", () => {
    const dup = {
      ...devSample,
      sections: [
        {
          id: "s",
          title: "x",
          steps: [
            { id: "a", text: "1" },
            { id: "a", text: "2" },
          ],
        },
      ],
    };
    expect(projectProblems(dup)).toEqual(['duplicate id "a"']);
    expect(projectProblems({ ...devSample, sections: [] })).toEqual([
      "has no sections",
    ]);
  });

  it("validates progress", () => {
    expect(isProgress({ projectId: "p", done: {}, updatedAt: "x" })).toBe(true);
    expect(
      isProgress({ projectId: "p", done: { a: -1 }, updatedAt: "x" }),
    ).toBe(false);
    expect(isProgress({ projectId: "p", done: [], updatedAt: "x" })).toBe(
      false,
    );
  });
});
