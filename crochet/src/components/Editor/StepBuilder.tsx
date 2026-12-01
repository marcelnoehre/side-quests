import { useMemo, useState } from "react";
import { formatSteps } from "../../lib/format";
import { DEFAULT_SECTION_TITLE, parseSteps } from "../../lib/parse";
import type { ParsedSection, ParsedStep } from "../../lib/parse";
import {
  addStitch,
  countStitches,
  makeLabel,
  modifyLast,
  parseInstruction,
  phrasesFor,
  readLabel,
  removeLast,
  renderInstruction,
  stitchesFor,
} from "../../lib/stitches";
import type {
  Instruction,
  Item,
  Mod,
  StitchItem,
  TextItem,
} from "../../lib/stitches";
import type { Terminology } from "../../types";
import { StepSequence } from "../StepSequence";
import styles from "./StepBuilder.module.css";

type Props = {
  terminology: Terminology;
  stepsText: string;
  onChange: (stepsText: string) => void;
};

type LabelKind = "Rnd" | "Row" | "none";
type Pos = { si: number; i: number };
type Group = { items: (StitchItem | TextItem)[]; times: number };

type BuilderState = {
  items: Item[];
  group?: Group;
  inMR: boolean;
  /** Undefined: same kind as the step before. */
  kind?: LabelKind;
  /** Undefined: next number after the step before. */
  from?: number;
  rounds: number;
  /** A label the builder can't express ("Petal 1"), kept as is while editing. */
  keptLabel?: string;
  /** Undefined: use the computed count. "" means no count. */
  count?: string;
  note: string;
};

const EMPTY: BuilderState = { items: [], inMR: false, rounds: 1, note: "" };

/** Steps before a position, in order. */
function stepsBefore(sections: ParsedSection[], pos: Pos): ParsedStep[] {
  return sections.flatMap((s, si) =>
    si < pos.si ? s.steps : si === pos.si ? s.steps.slice(0, pos.i) : [],
  );
}

function lastCount(steps: ParsedStep[]): number | undefined {
  for (let i = steps.length - 1; i >= 0; i--) {
    if (steps[i].stitchCount !== undefined) return steps[i].stitchCount;
  }
  return undefined;
}

function nextLabel(
  steps: ParsedStep[],
): { kind: "Rnd" | "Row"; from: number } | undefined {
  for (let i = steps.length - 1; i >= 0; i--) {
    const l = readLabel(steps[i].label);
    if (l) return { kind: l.kind, from: l.from + l.rounds };
  }
  return undefined;
}

export function StepBuilder({ terminology, stepsText, onChange }: Props) {
  const sections = useMemo(() => parseSteps(stepsText), [stepsText]);
  const [b, setB] = useState<BuilderState>(EMPTY);
  const [editing, setEditing] = useState<Pos>();
  const [target, setTarget] = useState<number>();
  const [custom, setCustom] = useState("");
  const [newSection, setNewSection] = useState<string>();

  const targetSi = Math.min(target ?? sections.length - 1, sections.length - 1);
  const pos: Pos = editing ?? {
    si: Math.max(targetSi, 0),
    i: sections[targetSi]?.steps.length ?? 0,
  };
  const before = stepsBefore(sections, pos);
  const prev = lastCount(before);
  const auto = nextLabel(before) ?? { kind: "Rnd" as const, from: 1 };
  const kind: LabelKind = b.kind ?? auto.kind;
  const from = b.from ?? auto.from;

  const instruction: Instruction = useMemo(() => {
    const items = b.group
      ? [
          ...b.items,
          { kind: "rep" as const, items: b.group.items, times: b.group.times },
        ]
      : b.items;
    return { items, inMR: b.inMR || undefined };
  }, [b.items, b.group, b.inMR]);

  const text = renderInstruction(instruction);
  const counted = countStitches(instruction, terminology, prev);
  const countValue =
    b.count !== undefined
      ? b.count === ""
        ? undefined
        : Number(b.count)
      : counted?.produced;
  const label =
    b.keptLabel ??
    (kind === "none" ? undefined : makeLabel(kind, from, b.rounds));

  const write = (next: ParsedSection[]) => onChange(formatSteps(next));
  const patch = (p: Partial<BuilderState>) => setB((s) => ({ ...s, ...p }));

  const clickStitch = (st: string) =>
    setB((s) =>
      s.group
        ? {
            ...s,
            group: {
              ...s.group,
              items: addStitch(s.group.items, st) as Group["items"],
            },
          }
        : { ...s, items: addStitch(s.items, st) },
    );
  const clickPhrase = (phrase: string) => {
    const item: TextItem = { kind: "text", text: phrase };
    setB((s) =>
      s.group
        ? { ...s, group: { ...s.group, items: [...s.group.items, item] } }
        : { ...s, items: [...s.items, item] },
    );
  };
  const modify = (m: "around" | Mod) =>
    setB((s) =>
      s.group
        ? {
            ...s,
            group: {
              ...s.group,
              items: modifyLast(s.group.items, m) as Group["items"],
            },
          }
        : { ...s, items: modifyLast(s.items, m) },
    );
  const undo = () =>
    setB((s) => {
      if (s.group) {
        return s.group.items.length
          ? {
              ...s,
              group: {
                ...s.group,
                items: removeLast(s.group.items) as Group["items"],
              },
            }
          : { ...s, group: undefined };
      }
      const last = s.items[s.items.length - 1];
      if (last?.kind === "rep") {
        // Reopen the group so its contents can be changed.
        return {
          ...s,
          items: s.items.slice(0, -1),
          group: { items: last.items, times: last.times },
        };
      }
      if (!last && s.inMR) return { ...s, inMR: false };
      return { ...s, items: removeLast(s.items) };
    });
  const closeGroup = () =>
    setB((s) => {
      if (!s.group) return s;
      if (!s.group.items.length) return { ...s, group: undefined };
      return {
        ...s,
        group: undefined,
        items: [
          ...s.items,
          { kind: "rep", items: s.group.items, times: s.group.times },
        ],
      };
    });

  const reset = () => {
    setB({ ...EMPTY, kind: b.kind });
    setEditing(undefined);
    setCustom("");
  };

  const canSave = instruction.items.length > 0 || b.inMR;

  const save = () => {
    if (!canSave) return;
    let rendered = renderInstruction(instruction);
    // "fasten off" -> "Fasten off"; stitch abbreviations stay lower case.
    if (instruction.items[0]?.kind === "text")
      rendered = rendered[0].toUpperCase() + rendered.slice(1);
    const step: ParsedStep = { text: rendered };
    if (label) step.label = label;
    if (countValue !== undefined && Number.isFinite(countValue))
      step.stitchCount = countValue;
    if (b.keptLabel === undefined && b.rounds > 1) step.repeat = b.rounds;
    if (b.note.trim()) step.note = b.note.trim();

    const next = sections.map((s) => ({ ...s, steps: [...s.steps] }));
    if (!next.length) next.push({ title: DEFAULT_SECTION_TITLE, steps: [] });
    if (editing) next[editing.si].steps[editing.i] = step;
    else next[pos.si].steps.push(step);
    write(next);

    // Ready for the next round: same label kind, next number, empty instructions.
    setB({ ...EMPTY, kind: b.kind });
    setEditing(undefined);
  };

  const edit = (p: Pos) => {
    const step = sections[p.si].steps[p.i];
    const ins = parseInstruction(step.text, terminology);
    const l = readLabel(step.label);
    const prevForStep = lastCount(stepsBefore(sections, p));
    const computed = countStitches(ins, terminology, prevForStep)?.produced;
    setB({
      items: ins.items,
      inMR: !!ins.inMR,
      kind: l ? l.kind : "none",
      from: l?.from,
      rounds: l ? l.rounds : (step.repeat ?? 1),
      keptLabel: step.label && !l ? step.label : undefined,
      count:
        step.stitchCount === computed
          ? undefined
          : step.stitchCount === undefined
            ? ""
            : String(step.stitchCount),
      note: step.note ?? "",
    });
    setEditing(p);
  };

  const move = (p: Pos, delta: -1 | 1) => {
    const next = sections.map((s) => ({ ...s, steps: [...s.steps] }));
    const steps = next[p.si].steps;
    const j = p.i + delta;
    if (j < 0 || j >= steps.length) return;
    [steps[p.i], steps[j]] = [steps[j], steps[p.i]];
    write(next);
    setEditing(undefined);
  };

  const remove = (p: Pos) => {
    const next = sections.map((s) => ({ ...s, steps: [...s.steps] }));
    next[p.si].steps.splice(p.i, 1);
    write(next);
    if (editing) reset();
  };

  const addSection = () => {
    const title = newSection?.trim();
    if (!title) return;
    write([...sections, { title, steps: [] }]);
    setTarget(sections.length);
    setNewSection(undefined);
    setEditing(undefined);
  };

  const removeSection = (si: number) => {
    const s = sections[si];
    if (
      s.steps.length &&
      !confirm(`Delete section “${s.title}” and its ${s.steps.length} steps?`)
    )
      return;
    write(sections.filter((_, j) => j !== si));
    setTarget(undefined);
    setEditing(undefined);
  };

  const stitches = stitchesFor(terminology);
  const lastItem = (b.group?.items ?? b.items).at(-1);
  const lastIsStitch = lastItem?.kind === "st";

  return (
    <div className={styles.wrap}>
      <div className={styles.list}>
        {sections.length === 0 && (
          <p className={styles.muted}>
            No steps yet. Build the first one below.
          </p>
        )}
        {sections.map((section, si) => (
          <section
            key={si}
            className={`${styles.section} ${si === pos.si && !editing ? styles.target : ""}`}
          >
            <header className={styles.sectionHead}>
              <h3>{section.title}</h3>
              {sections.length > 1 && (
                <button
                  type="button"
                  className={`btn btn-small ${si === pos.si && !editing ? styles.on : ""}`}
                  aria-pressed={si === pos.si && !editing}
                  onClick={() => {
                    setTarget(si);
                    setEditing(undefined);
                  }}
                >
                  Add here
                </button>
              )}
              <button
                type="button"
                className={styles.iconBtn}
                aria-label={`Delete section ${section.title}`}
                onClick={() => removeSection(si)}
              >
                ✕
              </button>
            </header>
            <ol className={styles.steps}>
              {section.steps.map((step, i) => {
                const isEditing = editing?.si === si && editing.i === i;
                return (
                  <li
                    key={i}
                    className={isEditing ? styles.editing : undefined}
                  >
                    <button
                      type="button"
                      className={styles.stepBtn}
                      onClick={() => edit({ si, i })}
                      aria-label={`Edit ${step.label ?? "step"}: ${step.text}`}
                    >
                      {step.label && (
                        <span className={styles.stepLabel}>{step.label}</span>
                      )}
                      <span className={styles.stepText}>
                        <StepSequence
                          text={step.text}
                          terminology={terminology}
                        />
                      </span>
                      {step.stitchCount !== undefined && (
                        <span className={styles.muted}>
                          ({step.stitchCount})
                        </span>
                      )}
                    </button>
                    <span className={styles.rowActions}>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        aria-label="Move up"
                        disabled={i === 0}
                        onClick={() => move({ si, i }, -1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        aria-label="Move down"
                        disabled={i === section.steps.length - 1}
                        onClick={() => move({ si, i }, 1)}
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        aria-label="Delete step"
                        onClick={() => remove({ si, i })}
                      >
                        ✕
                      </button>
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
        {newSection === undefined ? (
          <button
            type="button"
            className="btn btn-small"
            onClick={() => setNewSection("")}
          >
            + Section
          </button>
        ) : (
          <div className={styles.inline}>
            <input
              className="input"
              autoFocus
              placeholder="Section name, e.g. Head"
              value={newSection}
              onChange={(e) => setNewSection(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSection();
                }
                if (e.key === "Escape") setNewSection(undefined);
              }}
            />
            <button
              type="button"
              className="btn btn-small"
              onClick={addSection}
            >
              Add
            </button>
            <button
              type="button"
              className="btn btn-small"
              onClick={() => setNewSection(undefined)}
            >
              Cancel
            </button>
          </div>
        )}
      </div>

      <section className={styles.builder} aria-label="Step builder">
        <div className={styles.builderHead}>
          <h3>
            {editing ? "Edit step" : "New step"}
            {sections.length > 1 && !editing && (
              <span className={styles.muted}>
                {" "}
                in {sections[pos.si]?.title}
              </span>
            )}
          </h3>
        </div>

        <div className={styles.labelRow}>
          {b.keptLabel !== undefined ? (
            <span className={styles.kept}>
              {b.keptLabel}{" "}
              <button
                type="button"
                className={styles.linkBtn}
                onClick={() => patch({ keptLabel: undefined, kind: "Rnd" })}
              >
                change
              </button>
            </span>
          ) : (
            <>
              <div
                className={styles.segmented}
                role="radiogroup"
                aria-label="Label"
              >
                {(["Rnd", "Row", "none"] as LabelKind[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="radio"
                    aria-checked={kind === k}
                    className={kind === k ? styles.on : undefined}
                    onClick={() => patch({ kind: k })}
                  >
                    {k === "none" ? "No label" : k === "Rnd" ? "R" : k}
                  </button>
                ))}
              </div>
              {kind !== "none" && (
                <label className={styles.num}>
                  <span className="visually-hidden">{kind} number</span>
                  <input
                    className="input"
                    type="number"
                    min={1}
                    value={from}
                    onChange={(e) =>
                      patch({
                        from: e.target.value
                          ? Number(e.target.value)
                          : undefined,
                      })
                    }
                  />
                </label>
              )}
              <div className={styles.stepper}>
                <span>
                  {kind === "Row"
                    ? "Rows"
                    : kind === "Rnd"
                      ? "Rounds"
                      : "Times"}
                </span>
                <button
                  type="button"
                  className={styles.iconBtn}
                  aria-label="Fewer"
                  disabled={b.rounds <= 1}
                  onClick={() => patch({ rounds: b.rounds - 1 })}
                >
                  −
                </button>
                <span className={styles.stepperValue} aria-live="polite">
                  {b.rounds}
                </span>
                <button
                  type="button"
                  className={styles.iconBtn}
                  aria-label="More"
                  onClick={() => patch({ rounds: b.rounds + 1 })}
                >
                  +
                </button>
              </div>
            </>
          )}
        </div>

        <div className={styles.output} aria-live="polite">
          {label && <span className={styles.outLabel}>{label}</span>}
          {text ? (
            <StepSequence text={text} terminology={terminology} />
          ) : (
            <span className={styles.muted}>tap stitches below…</span>
          )}
          {b.group && <span className={styles.open}> (repeat open)</span>}
          {countValue !== undefined && Number.isFinite(countValue) && (
            <span className={styles.countOut}> ({countValue})</span>
          )}
        </div>
        {counted?.warning && b.count === undefined && (
          <p className={styles.warning}>{counted.warning}</p>
        )}

        <div className={styles.palette}>
          {stitches.map((s) => (
            <button
              key={s.key}
              type="button"
              className={styles.stitch}
              data-st={s.key}
              title={s.title}
              onClick={() => clickStitch(s.key)}
            >
              {s.key}
            </button>
          ))}
        </div>

        <div className={styles.tools}>
          <button
            type="button"
            className={styles.tool}
            disabled={!lastIsStitch}
            aria-pressed={lastItem?.kind === "st" && lastItem.mod === "BLO"}
            onClick={() => modify("BLO")}
            title="Back loop only, for the last stitch"
          >
            BLO
          </button>
          <button
            type="button"
            className={styles.tool}
            disabled={!lastIsStitch}
            aria-pressed={lastItem?.kind === "st" && lastItem.mod === "FLO"}
            onClick={() => modify("FLO")}
            title="Front loop only, for the last stitch"
          >
            FLO
          </button>
          <button
            type="button"
            className={styles.tool}
            disabled={!lastIsStitch || !!b.group}
            aria-pressed={lastItem?.kind === "st" && !!lastItem.around}
            onClick={() => modify("around")}
            title="Repeat the last stitch to the end of the round"
          >
            around
          </button>
          <button
            type="button"
            className={styles.tool}
            aria-pressed={b.inMR}
            onClick={() => patch({ inMR: !b.inMR })}
            title="Worked into a magic ring"
          >
            in MR
          </button>
          {!b.group ? (
            <button
              type="button"
              className={styles.tool}
              onClick={() => patch({ group: { items: [], times: 2 } })}
              title="Start a repeat: *sc, inc* x6"
            >
              *repeat*
            </button>
          ) : (
            <span className={styles.groupCtl}>
              <span>×</span>
              <input
                className={`input ${styles.times}`}
                type="number"
                min={1}
                aria-label="Repeat times"
                value={b.group.times}
                onChange={(e) =>
                  patch({
                    group: {
                      ...b.group!,
                      times: Math.max(1, Number(e.target.value) || 1),
                    },
                  })
                }
              />
              <button
                type="button"
                className={`${styles.tool} ${styles.on}`}
                onClick={closeGroup}
              >
                close *
              </button>
            </span>
          )}
        </div>

        <div className={styles.phrases}>
          {phrasesFor(terminology).map((p) => (
            <button
              key={p}
              type="button"
              className={styles.phrase}
              onClick={() => clickPhrase(p)}
            >
              {p}
            </button>
          ))}
        </div>

        <div className={styles.inline}>
          <input
            className="input"
            placeholder="Other text, e.g. 3 dc in next ch-sp"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && custom.trim()) {
                e.preventDefault();
                clickPhrase(custom.trim());
                setCustom("");
              }
            }}
          />
          <button
            type="button"
            className="btn btn-small"
            disabled={!custom.trim()}
            onClick={() => {
              clickPhrase(custom.trim());
              setCustom("");
            }}
          >
            Add text
          </button>
        </div>

        <div className={styles.extras}>
          <label className="field">
            <span>Stitch count</span>
            <input
              className="input"
              type="number"
              min={0}
              placeholder={
                counted?.produced !== undefined ? String(counted.produced) : "–"
              }
              value={b.count ?? ""}
              onChange={(e) =>
                patch({
                  count: e.target.value === "" ? undefined : e.target.value,
                })
              }
            />
          </label>
          <label className="field">
            <span>Note</span>
            <input
              className="input"
              placeholder="e.g. stuff before closing"
              value={b.note}
              onChange={(e) => patch({ note: e.target.value })}
            />
          </label>
        </div>

        <div className={styles.actions}>
          <button
            type="button"
            className="btn"
            onClick={undo}
            disabled={!b.items.length && !b.group && !b.inMR}
            aria-label="Undo last stitch"
          >
            ⌫
          </button>
          {editing ? (
            <>
              <button type="button" className="btn" onClick={reset}>
                Cancel
              </button>
              <button
                type="button"
                className={`btn btn-primary ${styles.add}`}
                disabled={!canSave}
                onClick={save}
              >
                Update step
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn"
                onClick={reset}
                disabled={!b.items.length && !b.group && !b.inMR}
              >
                Clear
              </button>
              <button
                type="button"
                className={`btn btn-primary ${styles.add}`}
                disabled={!canSave}
                onClick={save}
              >
                Add step
              </button>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
