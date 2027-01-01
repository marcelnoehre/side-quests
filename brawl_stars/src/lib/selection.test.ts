import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SELECTION,
  loadSelection,
  saveSelection,
  selectBrawlers,
  switchMode,
} from "./selection.ts";
import type { GoalSelection } from "./selection.ts";

const shelly = { id: 16000000 };
const barley = { id: 16000006 };
const mortis = { id: 16000011 };
const unknown = { id: 99999999 };
const all = [shelly, barley, mortis, unknown];

describe("selectBrawlers", () => {
  it("keeps everyone for all, including brawlers without a class", () => {
    expect(selectBrawlers(all, DEFAULT_SELECTION)).toEqual(all);
  });

  it("filters by class", () => {
    expect(selectBrawlers(all, { mode: "assassin", custom: [] })).toEqual([
      mortis,
    ]);
    expect(selectBrawlers(all, { mode: "artillery", custom: [] })).toEqual([
      barley,
    ]);
  });

  it("uses the custom ids only in custom mode and ignores ids not owned", () => {
    const custom = [unknown.id, shelly.id, 1];
    expect(selectBrawlers(all, { mode: "custom", custom })).toEqual([
      shelly,
      unknown,
    ]);
    expect(selectBrawlers(all, { mode: "assassin", custom })).toEqual([mortis]);
  });
});

describe("switchMode", () => {
  it("starts an empty custom selection from the current one", () => {
    expect(switchMode({ mode: "assassin", custom: [] }, "custom", all)).toEqual(
      { mode: "custom", custom: [mortis.id] },
    );
  });

  it("keeps an existing custom selection across modes", () => {
    const custom = [barley.id];
    const tank = switchMode({ mode: "custom", custom }, "tank", all);
    expect(tank).toEqual({ mode: "tank", custom });
    expect(switchMode(tank, "custom", all)).toEqual({ mode: "custom", custom });
  });
});

describe("stored selection", () => {
  const store = new Map<string, string>();
  const key = "brawl-stars:v1:goal-selection";

  beforeEach(() => {
    store.clear();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("round-trips", () => {
    const selection: GoalSelection = { mode: "custom", custom: [shelly.id] };
    saveSelection(selection);
    expect(loadSelection()).toEqual(selection);
  });

  it("falls back to all brawlers for missing or broken data", () => {
    expect(loadSelection()).toEqual(DEFAULT_SELECTION);
    for (const bad of [
      "{nope",
      "null",
      '{"mode":"healer","custom":[]}',
      '{"mode":"custom","custom":["1"]}',
      '{"mode":"custom"}',
    ]) {
      store.set(key, bad);
      expect(loadSelection()).toEqual(DEFAULT_SELECTION);
    }
  });

  it("does not throw without storage", () => {
    vi.stubGlobal("localStorage", undefined);
    expect(loadSelection()).toEqual(DEFAULT_SELECTION);
    expect(() => saveSelection(DEFAULT_SELECTION)).not.toThrow();
  });
});
