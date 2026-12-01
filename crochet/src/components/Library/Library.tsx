import { useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { STORAGE_KEYS } from "../../config";
import { startNewDraft } from "../../lib/draft";
import { projectHue } from "../../lib/hue";
import { importText } from "../../lib/importFile";
import { fraction, hasStarted, isFinished } from "../../lib/progress";
import { href, navigate } from "../../lib/route";
import { load } from "../../lib/storage";
import type { ProjectEntry, useProjects } from "../../lib/useProjects";
import { isProgress, isSettings } from "../../lib/validate";
import { ProgressBar } from "../ProgressBar";
import styles from "./Library.module.css";

type Props = { projects: ReturnType<typeof useProjects> };

function Card({ entry }: { entry: ProjectEntry }) {
  const { project, custom } = entry;
  const progress = load(STORAGE_KEYS.progress(project.id), isProgress);
  const started = hasStarted(progress);
  const value = progress ? fraction(project, progress) : 0;
  const finished = progress ? isFinished(project, progress) : false;
  const difficulty =
    project.difficulty &&
    project.difficulty[0].toUpperCase() + project.difficulty.slice(1);
  const meta = [difficulty, project.finishedSize].filter(Boolean).join(" · ");

  return (
    <li>
      <a
        className={styles.card}
        href={href({ name: "follow", id: project.id })}
        style={{ "--hue": projectHue(project.id) } as React.CSSProperties}
      >
        <span className={styles.swatch} aria-hidden="true" />
        <span className={styles.cardBody}>
          <span className={styles.cardTitle}>
            {project.title || "Untitled"}
            {custom && <span className={styles.tag}>Custom</span>}
          </span>
          {meta && <span className={styles.meta}>{meta}</span>}
          {started && (
            <span className={styles.cardProgress}>
              <ProgressBar value={value} label={`${project.title} progress`} />
              <span className={styles.meta}>
                {finished ? "Finished" : `${Math.round(value * 100)}%`}
              </span>
            </span>
          )}
        </span>
      </a>
    </li>
  );
}

export function Library({ projects }: Props) {
  const { entries, shadowed, deleteCustom, idTaken } = projects;
  const fileInput = useRef<HTMLInputElement>(null);
  const [importError, setImportError] = useState<string>();

  const bundled = entries.filter((e) => !e.custom);
  const custom = entries.filter((e) => e.custom);
  const lastId = load(STORAGE_KEYS.settings, isSettings)?.lastProjectId;
  const last = entries.find((e) => e.project.id === lastId);

  const onImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    const result = importText(file.name, await file.text(), idTaken);
    if (!result.ok) {
      setImportError(result.error);
      return;
    }
    setImportError(undefined);
    startNewDraft(result.project);
    navigate({ name: "new" });
  };

  return (
    <main className="page">
      <header className={styles.header}>
        <h1>Crochet directions</h1>
        <p className={styles.lead}>
          Pick a project and follow it one step at a time.
        </p>
        <div className={styles.actions}>
          <a className="btn btn-primary" href={href({ name: "new" })}>
            New project
          </a>
          <button
            type="button"
            className="btn"
            onClick={() => fileInput.current?.click()}
          >
            Import file
          </button>
          <input
            ref={fileInput}
            type="file"
            accept=".txt,.json,text/plain,application/json"
            hidden
            onChange={onImport}
          />
        </div>
        {importError && (
          <p className={styles.error} role="alert">
            {importError}
          </p>
        )}
      </header>

      {last && (
        <a
          className={styles.continue}
          href={href({ name: "follow", id: last.project.id })}
        >
          <span className={styles.meta}>Continue</span>
          <strong>{last.project.title || "Untitled"}</strong>
        </a>
      )}

      {shadowed.map((p) => (
        <p key={p.id} className={styles.notice}>
          “{p.title}” is now part of the library, so your local copy is hidden.
          Your progress carries over.{" "}
          <button
            type="button"
            className="btn btn-small"
            onClick={() => {
              if (
                confirm(
                  `Delete your local copy of “${p.title}”? Progress is kept.`,
                )
              )
                deleteCustom(p.id, true);
            }}
          >
            Delete local copy
          </button>
        </p>
      ))}

      {entries.length === 0 ? (
        <section className={styles.empty}>
          <h2>No projects yet</h2>
          <p>
            Type in a pattern or paste one you already have, and follow it step
            by step.
          </p>
          <a className="btn btn-primary" href={href({ name: "new" })}>
            Create your first project
          </a>
        </section>
      ) : (
        <>
          {bundled.length > 0 && (
            <section className={styles.section}>
              <h2>Library</h2>
              <ul className={styles.list}>
                {bundled.map((e) => (
                  <Card key={e.project.id} entry={e} />
                ))}
              </ul>
            </section>
          )}
          {custom.length > 0 && (
            <section className={styles.section}>
              <h2>Your projects</h2>
              <ul className={styles.list}>
                {custom.map((e) => (
                  <Card key={e.project.id} entry={e} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </main>
  );
}
