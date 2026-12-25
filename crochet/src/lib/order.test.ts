import { describe, expect, it } from "vitest";
import type { Project } from "../types";
import { applyOrder, isOrder, moveItem, sectionsReordered } from "./order";

const project = (...ids: string[]): Project => ({
  schemaVersion: 1,
  id: "p",
  title: "P",
  terminology: "US",
  sections: ids.map((id) => ({ id, title: id, steps: [] })),
});
const ids = (p: Project) => p.sections.map((s) => s.id).join("");

describe("order", () => {
  it("moves items both ways and ignores bad indexes", () => {
    expect(moveItem(["a", "b", "c"], 0, 2)).toEqual(["b", "c", "a"]);
    expect(moveItem(["a", "b", "c"], 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveItem(["a", "b"], 0, -1)).toEqual(["a", "b"]);
    expect(moveItem(["a", "b"], 1, 2)).toEqual(["a", "b"]);
  });

  it("applies the order without changing the project", () => {
    const p = project("a", "b", "c");
    expect(ids(applyOrder(p, ["c", "a", "b"]))).toBe("cab");
    expect(ids(p)).toBe("abc");
    expect(applyOrder(p, [])).toBe(p);
  });

  it("ignores unknown and repeated ids", () => {
    expect(ids(applyOrder(project("a", "b"), ["x", "b", "b", "a"]))).toBe("ba");
  });

  it("puts new sections after the one they follow in the pattern", () => {
    const p = project("n", "a", "b", "m", "o", "c");
    expect(ids(applyOrder(p, ["c", "b", "a"]))).toBe("ncbmoa");
  });

  it("validates stored data", () => {
    expect(isOrder(["a"])).toBe(true);
    expect(isOrder([1])).toBe(false);
    expect(isOrder({})).toBe(false);
  });

  it("sees moved sections, but not added or removed ones", () => {
    const p = project("a", "b", "c");
    expect(sectionsReordered(p, project("a", "x", "c"))).toBe(false);
    expect(sectionsReordered(p, project("b", "a", "c"))).toBe(true);
  });
});
