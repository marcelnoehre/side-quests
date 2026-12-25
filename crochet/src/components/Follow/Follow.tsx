import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { STORAGE_KEYS } from "../../config";
import { describeAbbr, usedAbbreviations } from "../../data/abbreviations";
import type { Abbreviation } from "../../data/abbreviations";
import { startNewDraft } from "../../lib/draft";
import { newProjectId } from "../../lib/ids";
import { applyOrder, isOrder } from "../../lib/order";
import {
  advance,
  afterReorder,
  back,
  currentStep,
  doneCount,
  emptyProgress,
  flatSteps,
  fraction,
  isDone,
  isFinished,
  jumpTo,
  required,
  toggleStep,
} from "../../lib/progress";
import type { FlatStep } from "../../lib/progress";
import { href, navigate } from "../../lib/route";
import { load, save } from "../../lib/storage";
import type { useProjects } from "../../lib/useProjects";
import { useStored } from "../../lib/useStored";
import { useWakeLock, wakeLockSupported } from "../../lib/useWakeLock";
import { isProgress, isSettings } from "../../lib/validate";
import type { Project, Settings } from "../../types";
import { ExportMenu } from "../ExportMenu";
import { ProgressBar } from "../ProgressBar";
import { StepSequence } from "../StepSequence";
import { SectionOrder } from "./SectionOrder";
import styles from "./Follow.module.css";

type Props = { id: string; projects: ReturnType<typeof useProjects> };

const noSettings = (): Settings => ({});
const patternOrder = (): string[] => [];

export function Follow({ id, projects }: Props) {
  const entry = projects.find(id);
  if (!entry) {
    return (
      <main className="page">
        <a className="btn btn-small" href={href({ name: "library" })}>
          ← Library
        </a>
        <h1 className={styles.notFound}>Project not found</h1>
        <p>It may have been deleted, or it only exists in another browser.</p>
      </main>
    );
  }
  return (
    <FollowProject key={id} project={entry.project} custom={entry.custom} />
  );
}

function announce(step: FlatStep | undefined, progressDone: number) {
  if (!step) return "";
  const parts = [step.label, step.text];
  if (step.stitchCount !== undefined)
    parts.push(`${step.stitchCount} stitches`);
  if (required(step) > 1)
    parts.push(`repetition ${progressDone + 1} of ${required(step)}`);
  return `Current step: ${parts.filter(Boolean).join(", ")}`;
}

function FollowProject({
  project: pattern,
  custom,
}: {
  project: Project;
  custom: boolean;
}) {
  const [order, setOrder] = useStored(
    STORAGE_KEYS.order(pattern.id),
    isOrder,
    patternOrder,
  );
  /** The project in the user's working order; everything below uses this one. */
  const project = useMemo(() => applyOrder(pattern, order), [pattern, order]);
  const [arranging, setArranging] = useState(false);
  const [progress, setProgress] = useStored(
    STORAGE_KEYS.progress(project.id),
    isProgress,
    () => emptyProgress(project.id),
  );
  const [settings, setSettings] = useStored(
    STORAGE_KEYS.settings,
    isSettings,
    noSettings,
  );
  const wakeLockOn = useWakeLock(!!settings.wakeLock);
  const [showDetails, setShowDetails] = useState(false);
  const [glossary, setGlossary] = useState<Abbreviation>();

  const steps = useMemo(() => flatSteps(project), [project]);
  const cur = currentStep(project, progress);
  const finished = isFinished(project, progress);
  const value = fraction(project, progress);
  const abbrs = useMemo(
    () =>
      usedAbbreviations(
        steps.map((s) => s.text),
        project.terminology,
      ),
    [steps, project.terminology],
  );

  // Remember the last opened project (for "Continue" in the library).
  useEffect(() => {
    const s = load(STORAGE_KEYS.settings, isSettings) ?? {};
    if (s.lastProjectId !== project.id)
      save(STORAGE_KEYS.settings, { ...s, lastProjectId: project.id });
  }, [project.id]);

  // Keep the current step in view.
  const rowRefs = useRef(new Map<string, HTMLElement>());
  const curId = cur?.id;
  useEffect(() => {
    if (!curId || arranging) return;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    rowRefs.current.get(curId)?.scrollIntoView({
      block: "center",
      behavior: reduce ? "auto" : "smooth",
    });
  }, [curId, arranging]);

  const reorder = (ids: string[] | undefined) => {
    setOrder(ids);
    setProgress((p) => afterReorder(applyOrder(pattern, ids ?? []), p));
  };

  const onDone = () => {
    setGlossary(undefined);
    setProgress((p) => advance(project, p));
  };
  const onBack = () => {
    setGlossary(undefined);
    setProgress((p) => back(project, p));
  };

  // Keyboard: Space / → done, ← back.
  const handlers = useRef({ onDone, onBack, arranging });
  useEffect(() => {
    handlers.current = { onDone, onBack, arranging };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (handlers.current.arranging) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target as HTMLElement;
      if (
        t.closest(
          "input, textarea, select, [contenteditable=true], [role=menu]",
        )
      )
        return;
      if (
        e.key === "ArrowRight" ||
        (e.key === " " && !t.closest("button, a, [role=button]"))
      ) {
        e.preventDefault();
        handlers.current.onDone();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlers.current.onBack();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const resetProgress = () => {
    if (confirm(`Reset all progress for “${project.title}”?`))
      setProgress(undefined);
  };

  const duplicate = () => {
    startNewDraft({
      ...project,
      id: newProjectId(),
      title: `${project.title} (copy)`,
    });
    navigate({ name: "new" });
  };

  const curDone = cur ? doneCount(progress, cur) : 0;
  const hasDetails =
    project.description ||
    project.materials ||
    project.gauge ||
    project.finishedSize ||
    project.notes ||
    abbrs.length > 0;

  return (
    <main className={`page ${styles.page}`}>
      <nav className={`${styles.topbar} no-print`}>
        <a className="btn btn-small" href={href({ name: "library" })}>
          ← Library
        </a>
        <div className={styles.topActions}>
          {custom ? (
            <a
              className="btn btn-small"
              href={href({ name: "edit", id: project.id })}
            >
              Edit
            </a>
          ) : (
            <button type="button" className="btn btn-small" onClick={duplicate}>
              Duplicate to edit
            </button>
          )}
          <ExportMenu project={project} print />
        </div>
      </nav>

      <header className={styles.header}>
        <h1>{project.title || "Untitled"}</h1>
        <div className={`${styles.progressRow} no-print`}>
          <ProgressBar value={value} label="Progress" />
          <span className={styles.pct}>{Math.round(value * 100)}%</span>
        </div>
        <div className={`${styles.headerActions} no-print`}>
          {hasDetails && (
            <button
              type="button"
              className="btn btn-small"
              aria-expanded={showDetails}
              aria-controls="details"
              onClick={() => setShowDetails((s) => !s)}
            >
              {showDetails ? "Hide details" : "Materials & notes"}
            </button>
          )}
          {project.sections.length > 1 && !arranging && (
            <button
              type="button"
              className="btn btn-small"
              onClick={() => setArranging(true)}
            >
              Change order
            </button>
          )}
          {wakeLockSupported() && (
            <label className={styles.toggle}>
              <input
                type="checkbox"
                checked={!!settings.wakeLock}
                onChange={(e) =>
                  setSettings((s) => ({ ...s, wakeLock: e.target.checked }))
                }
              />
              Keep screen on
              {settings.wakeLock && !wakeLockOn && (
                <span className={styles.muted}> (inactive)</span>
              )}
            </label>
          )}
          <button
            type="button"
            className={`btn btn-small ${styles.ghost}`}
            onClick={resetProgress}
            disabled={Object.keys(progress.done).length === 0}
          >
            Reset progress
          </button>
        </div>
      </header>

      {hasDetails && (
        <section
          id="details"
          className={`${styles.details} ${showDetails ? "" : styles.collapsed}`}
          aria-label="Project details"
        >
          {project.description && <p>{project.description}</p>}
          <dl className={styles.facts}>
            <dt>Terms</dt>
            <dd>
              {project.terminology === "US"
                ? "US crochet terms"
                : "UK crochet terms"}
            </dd>
            {project.difficulty && (
              <>
                <dt>Difficulty</dt>
                <dd className={styles.cap}>{project.difficulty}</dd>
              </>
            )}
            {project.materials?.yarn && (
              <>
                <dt>Yarn</dt>
                <dd>{project.materials.yarn}</dd>
              </>
            )}
            {project.materials?.hook && (
              <>
                <dt>Hook</dt>
                <dd>{project.materials.hook}</dd>
              </>
            )}
            {project.materials?.other?.length ? (
              <>
                <dt>Also</dt>
                <dd>{project.materials.other.join(", ")}</dd>
              </>
            ) : null}
            {project.gauge && (
              <>
                <dt>Gauge</dt>
                <dd>{project.gauge}</dd>
              </>
            )}
            {project.finishedSize && (
              <>
                <dt>Size</dt>
                <dd>{project.finishedSize}</dd>
              </>
            )}
          </dl>
          {project.notes && <p className={styles.notes}>{project.notes}</p>}
          {abbrs.length > 0 && (
            <>
              <h2 className={styles.detailsHeading}>Abbreviations</h2>
              <dl className={styles.facts}>
                {abbrs.map((a) => (
                  <div key={a.abbr} className={styles.factRow}>
                    <dt>{a.abbr}</dt>
                    <dd>{describeAbbr(a)}</dd>
                  </div>
                ))}
              </dl>
            </>
          )}
        </section>
      )}

      {finished && (
        <section className={`${styles.finished} no-print`} role="status">
          <strong>Finished!</strong> Every step is done.
          <button
            type="button"
            className="btn btn-small"
            onClick={resetProgress}
          >
            Start over
          </button>
        </section>
      )}

      {steps.length === 0 && (
        <p className={styles.muted}>This project has no steps yet.</p>
      )}

      {arranging && (
        <section
          className={`${styles.arrange} no-print`}
          aria-labelledby="arrange-heading"
        >
          <h2 id="arrange-heading">Working order</h2>
          <p className={styles.muted}>
            Drag the parts into the order you want to make them. Your progress
            is kept.
          </p>
          <SectionOrder
            sections={project.sections}
            isSectionDone={(s) =>
              s.steps.length > 0 && s.steps.every((st) => isDone(progress, st))
            }
            onReorder={reorder}
          />
          <div className={styles.arrangeActions}>
            <button
              type="button"
              className="btn"
              onClick={() => reorder(undefined)}
              disabled={project.sections.every(
                (s, i) => s.id === pattern.sections[i].id,
              )}
            >
              Original order
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setArranging(false)}
            >
              Done
            </button>
          </div>
        </section>
      )}

      {project.sections.map((section) => (
        <section
          key={section.id}
          className={`${styles.section} ${arranging ? styles.collapsed : ""}`}
        >
          {section.steps.length > 0 && (
            <h2 className={styles.sectionTitle}>{section.title}</h2>
          )}
          <ol className={styles.steps}>
            {section.steps.map((step) => {
              const done = isDone(progress, step);
              const count = doneCount(progress, step);
              const isCur = step.id === cur?.id && !finished;
              const reps = required(step);
              const select = () => {
                setGlossary(undefined);
                setProgress((p) => jumpTo(p, step.id));
              };
              return (
                <li
                  key={step.id}
                  ref={(el) => {
                    if (el) rowRefs.current.set(step.id, el);
                    else rowRefs.current.delete(step.id);
                  }}
                  className={[
                    styles.step,
                    done && styles.done,
                    isCur && styles.current,
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  aria-current={isCur ? "step" : undefined}
                >
                  <button
                    type="button"
                    className={styles.check}
                    aria-pressed={done}
                    aria-label={`${done ? "Mark not done" : "Mark done"}: ${step.label ?? step.text}`}
                    onClick={() => setProgress((p) => toggleStep(p, step))}
                  >
                    <span aria-hidden="true">{done ? "✓" : ""}</span>
                  </button>
                  <div
                    className={styles.stepMain}
                    role="button"
                    tabIndex={0}
                    aria-label={
                      isCur
                        ? undefined
                        : `Go to ${step.label ?? "step"}: ${step.text}`
                    }
                    onClick={select}
                    onKeyDown={(e: ReactKeyboardEvent) => {
                      if (e.key === "Enter") select();
                    }}
                  >
                    <div className={styles.stepLine}>
                      {step.label && (
                        <span className={styles.label}>{step.label}</span>
                      )}
                      <span className={styles.text}>
                        <StepSequence
                          text={step.text}
                          terminology={project.terminology}
                          onAbbr={setGlossary}
                        />
                      </span>
                      {step.stitchCount !== undefined && (
                        <span
                          className={styles.count}
                          title={`${step.stitchCount} stitches`}
                        >
                          ({step.stitchCount})
                        </span>
                      )}
                    </div>
                    {step.note && <p className={styles.note}>{step.note}</p>}
                    {reps > 1 && (
                      <div
                        className={styles.reps}
                        aria-label={`${count} of ${reps} done`}
                      >
                        <span className={styles.dots} aria-hidden="true">
                          {Array.from(
                            { length: Math.min(reps, 40) },
                            (_, i) => (
                              <span
                                key={i}
                                className={
                                  i < count ? styles.dotOn : styles.dot
                                }
                              />
                            ),
                          )}
                        </span>
                        <span className={styles.repCount}>
                          {count}/{reps}
                        </span>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      ))}

      <p className="visually-hidden" aria-live="polite">
        {finished ? "All steps done." : announce(cur, curDone)}
      </p>

      {steps.length > 0 && !arranging && (
        <div className={`${styles.controls} no-print`}>
          {glossary && (
            <div className={styles.glossary} role="status">
              <span>
                <strong>{glossary.abbr}</strong> {describeAbbr(glossary)}
              </span>
              <button
                type="button"
                className={styles.closeGlossary}
                aria-label="Close"
                onClick={() => setGlossary(undefined)}
              >
                ×
              </button>
            </div>
          )}
          <div className={styles.controlRow}>
            <button
              type="button"
              className="btn"
              onClick={onBack}
              aria-keyshortcuts="ArrowLeft"
            >
              ← Back
            </button>
            <button
              type="button"
              className={`btn btn-primary ${styles.doneBtn}`}
              onClick={onDone}
              disabled={finished}
              aria-keyshortcuts="Space ArrowRight"
            >
              {finished
                ? "All done"
                : cur && required(cur) > 1
                  ? `Done ${curDone + 1}/${required(cur)} →`
                  : "Done →"}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
