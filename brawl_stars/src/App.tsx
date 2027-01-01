import { useEffect, useMemo, useRef, useState } from "react";
import styles from "./App.module.css";
import { GoalSelection } from "./components/GoalSelection/GoalSelection.tsx";
import { PushNext } from "./components/PushNext/PushNext.tsx";
import { Summary } from "./components/Summary/Summary.tsx";
import { TrophyGrid } from "./components/TrophyGrid/TrophyGrid.tsx";
import type { TrophyGridHandle } from "./components/TrophyGrid/TrophyGrid.tsx";
import { PUSH_FLOOR } from "./config.ts";
import { columnCount } from "./lib/buckets.ts";
import {
  loadSelection,
  saveSelection,
  selectBrawlers,
} from "./lib/selection.ts";
import { DEFAULT_SORT, SORT_MODES, sortBrawlers } from "./lib/sort.ts";
import type { SortMode } from "./lib/sort.ts";
import { dividerRows, medianTrophies, pushGoal } from "./lib/stats.ts";
import { pushSuggestions } from "./lib/suggestions.ts";
import type { PlayerData } from "./types.ts";

const DATA_URL = `${import.meta.env.BASE_URL}data/player.json`;

const SORT_LABELS: Record<SortMode, string> = {
  trophiesAsc: "Lowest first",
  trophiesDesc: "Highest first",
  name: "Name",
  release: "Release order",
};

/** Read the static data file, bypassing the browser cache. */
async function loadData(): Promise<PlayerData> {
  const response = await fetch(DATA_URL, { cache: "no-store" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = (await response.json()) as PlayerData;
  if (!Array.isArray(data.brawlers)) throw new Error("Bad data");
  return data;
}

type LoadState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: PlayerData; loadedAt: number };

export default function App() {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [sortMode, setSortMode] = useState<SortMode>(DEFAULT_SORT);
  const [showLocked, setShowLocked] = useState(false);
  const [selection, setSelection] = useState(loadSelection);
  const grid = useRef<TrophyGridHandle>(null);

  useEffect(() => {
    let cancelled = false;
    loadData()
      .then((data) => {
        if (!cancelled) {
          setState({ status: "ready", data, loadedAt: Date.now() });
        }
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => saveSelection(selection), [selection]);

  const data = state.status === "ready" ? state.data : undefined;
  const derived = useMemo(() => {
    if (!data) return undefined;
    const selected = selectBrawlers(data.brawlers, selection);
    const push = pushGoal(selected);
    const sorted = sortBrawlers(selected, sortMode);
    const dividers = dividerRows(sorted, push.goal);
    const lines = [...dividers.values()];
    return {
      sorted,
      columns: columnCount(data.brawlers),
      median: medianTrophies(data.brawlers),
      push,
      suggestions: pushSuggestions(selected, push.goal),
      dividers,
      hasGoalLine: lines.some((line) => line.goal),
      hasPrestigeLines: lines.some((line) => line.prestige.length > 0),
    };
  }, [data, sortMode, selection]);

  if (state.status === "loading") {
    return (
      <main className={styles.app}>
        <p className={styles.message} role="status">
          Loading trophies…
        </p>
      </main>
    );
  }

  if (state.status === "error" || !derived) {
    return (
      <main className={styles.app}>
        <p className={styles.message} role="alert">
          <strong>Data couldn't be loaded.</strong>
          The last refresh failed; check the fetch workflow.
        </p>
      </main>
    );
  }

  const { brawlers, locked } = state.data;

  return (
    <main className={styles.app}>
      <Summary
        data={state.data}
        columns={derived.columns}
        push={derived.push}
        now={state.loadedAt}
      />

      <PushNext suggestions={derived.suggestions} goal={derived.push.goal} />

      <div className={styles.controls}>
        <p className={styles.legend}>
          <span>┊ median ({derived.median})</span>
          <span>▏ highest reached</span>
        </p>
        <div className={styles.options}>
          <GoalSelection
            brawlers={brawlers}
            selection={selection}
            onChange={setSelection}
          />
          {derived.push.goal === 0 && (
            <span role="status">
              {derived.sorted.length === 0
                ? "No brawlers selected"
                : `No goal: none of them has ${PUSH_FLOOR}+ trophies`}
            </span>
          )}
          {(derived.hasGoalLine || derived.hasPrestigeLines) && (
            <div className={styles.jump} role="group" aria-label="Jump to">
              Jump to
              {derived.hasGoalLine && (
                <button
                  type="button"
                  className={styles.goalButton}
                  onClick={() => grid.current?.jumpTo("goal")}
                >
                  Goal {derived.push.goal}
                </button>
              )}
              {derived.hasPrestigeLines && (
                <button
                  type="button"
                  className={styles.prestigeButton}
                  title="Each click jumps to the next prestige line"
                  onClick={() => grid.current?.jumpTo("prestige")}
                >
                  Next prestige
                </button>
              )}
            </div>
          )}
          {locked.length > 0 && (
            <label>
              <input
                type="checkbox"
                checked={showLocked}
                onChange={(event) => setShowLocked(event.target.checked)}
              />
              Show locked ({locked.length})
            </label>
          )}
          <label>
            Sort
            <select
              value={sortMode}
              onChange={(event) => setSortMode(event.target.value as SortMode)}
            >
              {SORT_MODES.map((mode) => (
                <option key={mode} value={mode}>
                  {SORT_LABELS[mode]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <TrophyGrid
        ref={grid}
        brawlers={derived.sorted}
        locked={showLocked ? locked : []}
        columns={derived.columns}
        median={derived.median}
        push={derived.push}
        dividers={derived.dividers}
        caption={`Trophy progress of ${derived.sorted.length} brawlers in steps of 100`}
      />
    </main>
  );
}
