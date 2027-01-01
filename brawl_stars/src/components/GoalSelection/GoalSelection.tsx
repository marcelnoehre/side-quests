import { useMemo, useRef } from "react";
import { sortBrawlers } from "../../lib/sort.ts";
import {
  BRAWLER_CLASS_NAMES,
  brawlerClass,
  CLASS_LABELS,
  selectBrawlers,
  SELECTION_MODES,
  switchMode,
} from "../../lib/selection.ts";
import type {
  GoalSelection as Selection,
  SelectionMode,
} from "../../lib/selection.ts";
import type { Brawler } from "../../types.ts";
import styles from "./GoalSelection.module.css";

type Props = {
  /** All owned brawlers. */
  brawlers: readonly Brawler[];
  selection: Selection;
  onChange: (selection: Selection) => void;
};

const MODE_LABELS: Record<SelectionMode, string> = {
  all: "All brawlers",
  ...CLASS_LABELS,
  custom: "Custom",
};

/** Picks the brawlers the goal is computed for: everyone, one class or a custom set. */
export function GoalSelection({ brawlers, selection, onChange }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const isCustom = selection.mode === "custom";

  const groups = useMemo(() => {
    const byName = sortBrawlers(brawlers, "name");
    return [...BRAWLER_CLASS_NAMES, undefined]
      .map((name) => ({
        label: name ? CLASS_LABELS[name] : "No class yet",
        members: byName.filter((b) => brawlerClass(b.id) === name),
      }))
      .filter(({ members }) => members.length > 0);
  }, [brawlers]);

  const picked = new Set(selection.custom);
  const toggle = (members: readonly Brawler[], on: boolean) => {
    const next = new Set(picked);
    for (const { id } of members) {
      if (on) next.add(id);
      else next.delete(id);
    }
    onChange({ mode: "custom", custom: [...next] });
  };

  const changeMode = (mode: SelectionMode) => {
    onChange(switchMode(selection, mode, brawlers));
    if (mode === "custom") dialog.current?.showModal();
  };

  return (
    <div className={styles.goalSelection}>
      <label>
        Goal for
        <select
          value={selection.mode}
          onChange={(event) => changeMode(event.target.value as SelectionMode)}
        >
          {SELECTION_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {MODE_LABELS[mode]} (
              {selectBrawlers(brawlers, { ...selection, mode }).length})
            </option>
          ))}
        </select>
      </label>
      {isCustom && (
        <button
          type="button"
          className={styles.button}
          onClick={() => dialog.current?.showModal()}
        >
          Edit
        </button>
      )}

      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="goal-selection-title"
        onClick={(event) => {
          // Only the backdrop: the content covers the rest of the dialog.
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className={styles.content}>
          <header className={styles.header}>
            <h2 id="goal-selection-title">Brawlers for the goal</h2>
            <span>
              {brawlers.filter((b) => picked.has(b.id)).length} of{" "}
              {brawlers.length}
            </span>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.button}
                onClick={() => toggle(brawlers, true)}
              >
                All
              </button>
              <button
                type="button"
                className={styles.button}
                onClick={() => toggle(brawlers, false)}
              >
                None
              </button>
              <button
                type="button"
                className={`${styles.button} ${styles.done}`}
                onClick={() => dialog.current?.close()}
              >
                Done
              </button>
            </div>
          </header>

          <div className={styles.groups}>
            {groups.map(({ label, members }) => {
              const count = members.filter((b) => picked.has(b.id)).length;
              const full = count === members.length;
              return (
                <fieldset key={label} className={styles.group}>
                  <legend>
                    <label>
                      <input
                        type="checkbox"
                        checked={full}
                        ref={(input) => {
                          if (input) input.indeterminate = count > 0 && !full;
                        }}
                        onChange={() => toggle(members, !full)}
                      />
                      {label} ({count}/{members.length})
                    </label>
                  </legend>
                  <div className={styles.brawlers}>
                    {members.map((brawler) => (
                      <label key={brawler.id} className={styles.brawler}>
                        <input
                          type="checkbox"
                          checked={picked.has(brawler.id)}
                          onChange={(event) =>
                            toggle([brawler], event.target.checked)
                          }
                        />
                        <img
                          src={brawler.imageUrl}
                          alt=""
                          width={28}
                          height={28}
                          loading="lazy"
                        />
                        <span className={styles.name}>{brawler.name}</span>
                        <span className={styles.trophies}>
                          {brawler.trophies}
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>
        </div>
      </dialog>
    </div>
  );
}
