import { useEffect, useRef, useState } from "react";
import { downloadProject } from "../lib/download";
import type { Project } from "../types";
import styles from "./ExportMenu.module.css";

type Props = {
  project: Project;
  /** Show "Print / Save as PDF" (only on pages with a print layout). */
  print?: boolean;
};

export function ExportMenu({ project, print }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent && e.key !== "Escape") return;
      if (e instanceof MouseEvent && ref.current?.contains(e.target as Node))
        return;
      setOpen(false);
    };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const pick = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };

  return (
    <div className={styles.wrap} ref={ref}>
      <button
        type="button"
        className="btn btn-small"
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((o) => !o)}
      >
        Export
      </button>
      {open && (
        <div className={styles.menu} role="menu">
          <button
            role="menuitem"
            onClick={pick(() => downloadProject(project, "txt"))}
          >
            Text <small>.txt</small>
          </button>
          <button
            role="menuitem"
            onClick={pick(() => downloadProject(project, "md"))}
          >
            Markdown <small>.md</small>
          </button>
          <button
            role="menuitem"
            onClick={pick(() => downloadProject(project, "json"))}
          >
            Project file <small>.crochet.json</small>
          </button>
          {print && (
            <button role="menuitem" onClick={pick(() => window.print())}>
              Print / Save as PDF
            </button>
          )}
        </div>
      )}
    </div>
  );
}
