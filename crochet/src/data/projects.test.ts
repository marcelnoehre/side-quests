import { describe, expect, it, vi } from "vitest";
import { projectProblems } from "../lib/validate";
import { devSample } from "./dev-sample";
import { bundledFiles, loadBundled } from "./projects";

describe("bundled projects", () => {
  // Passes with zero files: the library may be empty.
  it.each(bundledFiles.map((f) => [f.path, f.data]))(
    "%s is a valid project",
    (_path, data) => {
      expect(projectProblems(data)).toEqual([]);
    },
  );

  it("have unique project ids", () => {
    const ids = bundledFiles.map((f) => (f.data as { id: string }).id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("the dev sample is valid", () => {
    expect(projectProblems(devSample)).toEqual([]);
  });
});

describe("loadBundled", () => {
  it("skips invalid files and duplicate ids, sorts by title", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const b = { ...devSample, id: "b", title: "B" };
    const a = { ...devSample, id: "a", title: "A" };
    const out = loadBundled(
      [
        { path: "b", data: b },
        { path: "bad", data: { nope: true } },
        { path: "a", data: a },
        { path: "a2", data: { ...a, title: "A again" } },
      ],
      [],
    );
    expect(out.map((p) => p.id)).toEqual(["a", "b"]);
    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
  });

  it("adds extra projects only when given", () => {
    expect(loadBundled([])).toEqual([]);
    expect(loadBundled([], [devSample])).toEqual([devSample]);
  });
});
