import { useMemo, useState } from "react";
import {
  blankProject,
  cleanProject,
  draftFrom,
  draftKey,
  isDraft,
  startNewDraft,
} from "../../lib/draft";
import type { Draft } from "../../lib/draft";
import { newProjectId } from "../../lib/ids";
import { sectionsReordered } from "../../lib/order";
import { assignIds, parseSteps } from "../../lib/parse";
import { href, navigate } from "../../lib/route";
import { remove } from "../../lib/storage";
import type { useProjects } from "../../lib/useProjects";
import { useStored } from "../../lib/useStored";
import { DIFFICULTIES } from "../../types";
import type { Difficulty, Materials, Project, Terminology } from "../../types";
import { ExportMenu } from "../ExportMenu";
import { StepText } from "../StepText";
import { StepBuilder } from "./StepBuilder";
import { STORAGE_KEYS } from "../../config";
import styles from "./Editor.module.css";

type Props = { id?: string; projects: ReturnType<typeof useProjects> };

export function Editor({ id, projects }: Props) {
  const entry = id ? projects.find(id) : undefined;

  if (id && !entry) {
    return (
      <main className="page">
        <a className="btn btn-small" href={href({ name: "library" })}>
          ← Library
        </a>
        <h1 className={styles.title}>Project not found</h1>
      </main>
    );
  }

  if (entry && !entry.custom) {
    const duplicate = () => {
      startNewDraft({
        ...entry.project,
        id: newProjectId(),
        title: `${entry.project.title} (copy)`,
      });
      navigate({ name: "new" });
    };
    return (
      <main className="page">
        <a
          className="btn btn-small"
          href={href({ name: "follow", id: entry.project.id })}
        >
          ← Back
        </a>
        <h1 className={styles.title}>{entry.project.title}</h1>
        <p>
          Library projects can't be edited here. Make your own copy to change
          it.
        </p>
        <button type="button" className="btn btn-primary" onClick={duplicate}>
          Duplicate to edit
        </button>
      </main>
    );
  }

  return <EditorForm base={entry?.project} projects={projects} />;
}

function EditorForm({
  base,
  projects,
}: {
  base?: Project;
  projects: ReturnType<typeof useProjects>;
}) {
  const [draft, setDraft] = useStored(draftKey(base?.id), isDraft, () =>
    draftFrom(base ?? blankProject()),
  );
  const [error, setError] = useState<string>();
  const [moreOpen, setMoreOpen] = useState(() => {
    const p = draft.project;
    return !!(
      p.description ||
      p.difficulty ||
      p.materials ||
      p.gauge ||
      p.finishedSize ||
      p.notes
    );
  });
  // Pasted or imported patterns are easier to check as text; new ones start with buttons.
  const [mode, setMode] = useState<"build" | "text">(() =>
    draft.stepsText.trim() && !base ? "text" : "build",
  );
  const { project, stepsText } = draft;
  const isNew = !base;

  const parsed = useMemo(() => parseSteps(stepsText), [stepsText]);
  const stepCount = parsed.reduce((n, s) => n + s.steps.length, 0);

  /** The project as it would be saved right now. */
  const result = useMemo(
    () =>
      cleanProject({
        ...project,
        sections: assignIds(parsed, project.sections),
      }),
    [project, parsed],
  );

  const dirty = useMemo(() => {
    if (base) return JSON.stringify(draft) !== JSON.stringify(draftFrom(base));
    return project.title.trim() !== "" || stepsText.trim() !== "";
  }, [base, draft, project.title, stepsText]);

  const update = (patch: Partial<Project>) =>
    setDraft((d: Draft) => ({ ...d, project: { ...d.project, ...patch } }));
  const updateMaterials = (patch: Partial<Materials>) =>
    setDraft((d: Draft) => ({
      ...d,
      project: {
        ...d.project,
        materials: { ...d.project.materials, ...patch },
      },
    }));

  const onSave = () => {
    if (!result.title) return setError("Give the project a title.");
    if (stepCount === 0) return setError("Add at least one step.");
    let toSave = result;
    if (isNew && projects.idTaken(toSave.id))
      toSave = { ...toSave, id: newProjectId() };
    // Sections moved in the editor win over an older working order.
    if (base && sectionsReordered(base, toSave))
      remove(STORAGE_KEYS.order(base.id));
    projects.saveCustom(toSave);
    setDraft(undefined);
    navigate({ name: "follow", id: toSave.id });
  };

  const onDiscard = () => {
    if (
      !confirm(
        isNew ? "Discard this new project?" : "Discard your unsaved changes?",
      )
    )
      return;
    setDraft(undefined);
    setError(undefined);
    if (isNew) navigate({ name: "library" });
  };

  const onDelete = () => {
    if (!base) return;
    if (
      !confirm(`Delete “${base.title}” and its progress? This can't be undone.`)
    )
      return;
    projects.deleteCustom(base.id);
    navigate({ name: "library" });
  };

  return (
    <main className={`page ${styles.page}`}>
      <nav className={styles.topbar}>
        <a
          className="btn btn-small"
          href={
            base
              ? href({ name: "follow", id: base.id })
              : href({ name: "library" })
          }
        >
          ← {base ? "Back" : "Library"}
        </a>
        <ExportMenu project={result} />
      </nav>

      <h1 className={styles.title}>{isNew ? "New project" : "Edit project"}</h1>
      {dirty && (
        <p className={styles.draftNote}>
          Unsaved changes are kept in this browser until you save or discard
          them.
        </p>
      )}

      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          onSave();
        }}
      >
        <div className={styles.basics}>
          <label className="field">
            <span>Title</span>
            <input
              className="input"
              value={project.title}
              onChange={(e) => update({ title: e.target.value })}
              required
              placeholder="e.g. Striped coaster"
            />
          </label>
          <div className="field">
            <span id="terms-label">Terms</span>
            <div
              className={styles.segmented}
              role="radiogroup"
              aria-labelledby="terms-label"
            >
              {(["US", "UK"] as Terminology[]).map((t) => (
                <label key={t}>
                  <input
                    type="radio"
                    name="terminology"
                    checked={project.terminology === t}
                    onChange={() => update({ terminology: t })}
                  />
                  <span>{t}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <details
          className={styles.more}
          open={moreOpen}
          onToggle={(e) => setMoreOpen(e.currentTarget.open)}
        >
          <summary>Materials, size &amp; notes</summary>
          <fieldset className={styles.meta}>
            <legend className="visually-hidden">About the project</legend>
            <label className={`field ${styles.wide}`}>
              <span>Description</span>
              <textarea
                className="input"
                rows={2}
                value={project.description ?? ""}
                onChange={(e) => update({ description: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Difficulty</span>
              <select
                className="input"
                value={project.difficulty ?? ""}
                onChange={(e) =>
                  update({
                    difficulty: (e.target.value || undefined) as
                      Difficulty | undefined,
                  })
                }
              >
                <option value="">–</option>
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d[0].toUpperCase() + d.slice(1)}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Yarn</span>
              <input
                className="input"
                value={project.materials?.yarn ?? ""}
                onChange={(e) => updateMaterials({ yarn: e.target.value })}
                placeholder="e.g. DK cotton, 50 g"
              />
            </label>
            <label className="field">
              <span>Hook</span>
              <input
                className="input"
                value={project.materials?.hook ?? ""}
                onChange={(e) => updateMaterials({ hook: e.target.value })}
                placeholder="e.g. 3.5 mm"
              />
            </label>
            <label className="field">
              <span>Gauge</span>
              <input
                className="input"
                value={project.gauge ?? ""}
                onChange={(e) => update({ gauge: e.target.value })}
              />
            </label>
            <label className="field">
              <span>Finished size</span>
              <input
                className="input"
                value={project.finishedSize ?? ""}
                onChange={(e) => update({ finishedSize: e.target.value })}
              />
            </label>
            <label className={`field ${styles.wide}`}>
              <span>Other materials (one per line)</span>
              <textarea
                className="input"
                rows={2}
                value={(project.materials?.other ?? []).join("\n")}
                onChange={(e) =>
                  updateMaterials({
                    other: e.target.value
                      ? e.target.value.split("\n")
                      : undefined,
                  })
                }
                placeholder={"Stitch marker\nTapestry needle"}
              />
            </label>
            <label className={`field ${styles.wide}`}>
              <span>Notes</span>
              <textarea
                className="input"
                rows={3}
                value={project.notes ?? ""}
                onChange={(e) => update({ notes: e.target.value })}
              />
            </label>
          </fieldset>
        </details>

        <section className={styles.stepsArea} aria-labelledby="steps-heading">
          <div className={styles.stepsHead}>
            <h2 id="steps-heading">Steps</h2>
            <div
              className={styles.tabs}
              role="tablist"
              aria-label="How to enter steps"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "build"}
                onClick={() => setMode("build")}
              >
                Tap stitches
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "text"}
                onClick={() => setMode("text")}
              >
                Type / paste
              </button>
            </div>
          </div>

          {mode === "build" ? (
            <StepBuilder
              terminology={project.terminology}
              stepsText={stepsText}
              onChange={(text) =>
                setDraft((d: Draft) => ({ ...d, stepsText: text }))
              }
            />
          ) : (
            <div className={styles.entry}>
              <div className={styles.entryCol}>
                <label className="field">
                  <span>Steps, one per line</span>
                  <textarea
                    className={`input ${styles.steps}`}
                    value={stepsText}
                    onChange={(e) =>
                      setDraft((d: Draft) => ({
                        ...d,
                        stepsText: e.target.value,
                      }))
                    }
                    spellCheck={false}
                    rows={16}
                    placeholder={
                      "# Body\nR1: 6 SC in MR (6)\nR2: CH, 6 INC, SLST (12)\nR3-5: CH, SC around, SLST (12)\n> stuff before closing\nFasten off."
                    }
                  />
                </label>
                <details className={styles.help}>
                  <summary>How to write steps</summary>
                  <dl>
                    <dt>
                      <code># Body</code>
                    </dt>
                    <dd>starts a new section</dd>
                    <dt>
                      <code>R3: CH, 6(SC INC), SLST (18)</code>
                    </dt>
                    <dd>
                      label, instructions, stitch count. Labels: R, Rnd, Round,
                      Row + a number.
                    </dd>
                    <dt>
                      <code>R4-8: SC around (18)</code>
                    </dt>
                    <dd>a range becomes one step you tick off 5 times</dd>
                    <dt>
                      <code>Rep x3: dc across</code>
                    </dt>
                    <dd>a repeated step without a label</dd>
                    <dt>
                      <code>&gt; leave a long tail</code>
                    </dt>
                    <dd>a note for the step above</dd>
                    <dt>
                      <code>// comment</code>
                    </dt>
                    <dd>ignored</dd>
                  </dl>
                  <p>Any other line is a step as written.</p>
                </details>
              </div>

              <section className={styles.preview} aria-label="Preview">
                <h2>
                  Preview{" "}
                  <span className={styles.muted}>· {stepCount} steps</span>
                </h2>
                {stepCount === 0 ? (
                  <p className={styles.muted}>Steps appear here as you type.</p>
                ) : (
                  parsed.map((section, si) => (
                    <div key={si}>
                      <h3>{section.title}</h3>
                      <ol>
                        {section.steps.map((st, i) => (
                          <li key={i}>
                            {st.label && <strong>{st.label} </strong>}
                            <StepText
                              text={st.text}
                              terminology={project.terminology}
                            />
                            {st.stitchCount !== undefined && (
                              <span className={styles.muted}>
                                {" "}
                                ({st.stitchCount})
                              </span>
                            )}
                            {st.repeat && (
                              <span className={styles.badge}>×{st.repeat}</span>
                            )}
                            {st.note && (
                              <div className={styles.note}>{st.note}</div>
                            )}
                          </li>
                        ))}
                      </ol>
                    </div>
                  ))
                )}
              </section>
            </div>
          )}
        </section>

        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}

        <div className={styles.actions}>
          <button type="submit" className="btn btn-primary">
            {isNew ? "Create project" : "Save"}
          </button>
          {dirty && (
            <button type="button" className="btn" onClick={onDiscard}>
              Discard {isNew ? "" : "changes"}
            </button>
          )}
          {base && (
            <button
              type="button"
              className={`btn btn-danger ${styles.delete}`}
              onClick={onDelete}
            >
              Delete project
            </button>
          )}
        </div>
      </form>
    </main>
  );
}
