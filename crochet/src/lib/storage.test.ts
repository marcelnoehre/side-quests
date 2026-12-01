import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryStorage } from "../test/memoryStorage";
import { fullKey, load, remove, save, storageAvailable } from "./storage";
import { isProgress } from "./validate";

const progress = {
  projectId: "p",
  done: { a: 1 },
  updatedAt: "2026-12-01T00:00:00.000Z",
};

afterEach(() => vi.unstubAllGlobals());

describe("storage", () => {
  it("round-trips with the versioned prefix", () => {
    const store = new MemoryStorage();
    vi.stubGlobal("localStorage", store);
    expect(save("progress:p", progress)).toBe(true);
    expect(store.getItem("crochet:v1:progress:p")).not.toBeNull();
    expect(load("progress:p", isProgress)).toEqual(progress);
    remove("progress:p");
    expect(load("progress:p", isProgress)).toBeUndefined();
  });

  it("ignores garbage and wrong shapes", () => {
    const store = new MemoryStorage();
    vi.stubGlobal("localStorage", store);
    store.setItem(fullKey("x"), "{not json");
    expect(load("x", isProgress)).toBeUndefined();
    store.setItem(fullKey("y"), JSON.stringify({ projectId: 3 }));
    expect(load("y", isProgress)).toBeUndefined();
  });

  it("does not throw when storage throws", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
      removeItem: () => {
        throw new Error("denied");
      },
    });
    expect(load("progress:p", isProgress)).toBeUndefined();
    expect(save("progress:p", progress)).toBe(false);
    expect(() => remove("progress:p")).not.toThrow();
    expect(storageAvailable()).toBe(false);
  });

  it("reports a full storage as a failed write", () => {
    vi.stubGlobal("localStorage", new MemoryStorage(10));
    expect(save("progress:p", progress)).toBe(false);
  });

  it("works when storage is missing", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(load("progress:p", isProgress)).toBeUndefined();
    expect(save("progress:p", progress)).toBe(false);
    expect(storageAvailable()).toBe(false);
  });
});
