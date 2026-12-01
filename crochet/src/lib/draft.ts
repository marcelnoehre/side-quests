import { DEFAULT_TERMINOLOGY, STORAGE_KEYS } from "../config";
import type { Project } from "../types";
import { formatSteps } from "./format";
import { newProjectId } from "./ids";
import { save } from "./storage";
import { isProject } from "./validate";

/** Unsaved editor state: the project's metadata plus the steps as text. */
export type Draft = {
  project: Project;
  stepsText: string;
};

export const NEW_DRAFT_ID = "new";

export const draftKey = (id: string | undefined) =>
  STORAGE_KEYS.draft(id ?? NEW_DRAFT_ID);

export function isDraft(v: unknown): v is Draft {
  return (
    typeof v === "object" &&
    v !== null &&
    isProject((v as Draft).project) &&
    typeof (v as Draft).stepsText === "string"
  );
}

export function blankProject(): Project {
  return {
    schemaVersion: 1,
    id: newProjectId(),
    title: "",
    terminology: DEFAULT_TERMINOLOGY,
    // No sections yet: the first added step creates one.
    sections: [],
  };
}

export function draftFrom(project: Project): Draft {
  return { project, stepsText: formatSteps(project.sections) };
}

/**
 * Drop empty optional fields that the form leaves behind ("" and empty lists), and trim
 * text. Used before saving and exporting.
 */
export function cleanProject(p: Project): Project {
  const t = (s: string | undefined) => {
    const v = s?.trim();
    return v ? v : undefined;
  };
  const other = p.materials?.other?.map((o) => o.trim()).filter(Boolean);
  const materials = {
    yarn: t(p.materials?.yarn),
    hook: t(p.materials?.hook),
    other: other?.length ? other : undefined,
  };
  const out: Project = {
    schemaVersion: 1,
    id: p.id,
    title: p.title.trim(),
    description: t(p.description),
    difficulty: p.difficulty,
    terminology: p.terminology,
    materials:
      materials.yarn || materials.hook || materials.other
        ? materials
        : undefined,
    gauge: t(p.gauge),
    finishedSize: t(p.finishedSize),
    notes: t(p.notes),
    sections: p.sections,
  };
  // Drop undefined keys so exported JSON stays tidy.
  return JSON.parse(JSON.stringify(out)) as Project;
}

/** Put a project into the "new project" draft (used by import and duplicate). */
export function startNewDraft(project: Project): boolean {
  return save(draftKey(undefined), draftFrom(project));
}
