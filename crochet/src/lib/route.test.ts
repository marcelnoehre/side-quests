import { describe, expect, it } from "vitest";
import { href, parseHash } from "./route";

describe("route", () => {
  it.each([
    ["", { name: "library" }],
    ["#/", { name: "library" }],
    ["#/nonsense", { name: "library" }],
    ["#/p", { name: "library" }],
    ["#/p/abc-123", { name: "follow", id: "abc-123" }],
    ["#/p/abc-123/", { name: "follow", id: "abc-123" }],
    ["#/edit/x", { name: "edit", id: "x" }],
    ["#/new", { name: "new" }],
  ])("parses %s", (hash, route) => {
    expect(parseHash(hash)).toEqual(route);
  });

  it("round-trips ids with special characters", () => {
    const route = { name: "follow", id: "a b/ä" } as const;
    expect(parseHash(href(route))).toEqual(route);
  });
});
