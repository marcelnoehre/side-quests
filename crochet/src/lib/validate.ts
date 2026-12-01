import { DIFFICULTIES } from "../types";
import type {
  Difficulty,
  Materials,
  Progress,
  Project,
  Section,
  Settings,
  Step,
} from "../types";

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const optStr = (v: unknown) => v === undefined || typeof v === "string";
const nonEmptyStr = (v: unknown): v is string =>
  typeof v === "string" && v.length > 0;
const optPosInt = (v: unknown) =>
  v === undefined || (typeof v === "number" && Number.isInteger(v) && v >= 0);

export function isStep(v: unknown): v is Step {
  return (
    isObj(v) &&
    nonEmptyStr(v.id) &&
    typeof v.text === "string" &&
    optStr(v.label) &&
    optStr(v.note) &&
    optPosInt(v.stitchCount) &&
    (v.repeat === undefined ||
      (typeof v.repeat === "number" &&
        Number.isInteger(v.repeat) &&
        v.repeat >= 1))
  );
}

export function isSection(v: unknown): v is Section {
  return (
    isObj(v) &&
    nonEmptyStr(v.id) &&
    typeof v.title === "string" &&
    Array.isArray(v.steps) &&
    v.steps.every(isStep)
  );
}

function isMaterials(v: unknown): v is Materials {
  return (
    isObj(v) &&
    optStr(v.yarn) &&
    optStr(v.hook) &&
    (v.other === undefined ||
      (Array.isArray(v.other) && v.other.every((o) => typeof o === "string")))
  );
}

/** Shape check only; see `projectProblems` for id uniqueness. */
export function isProject(v: unknown): v is Project {
  return (
    isObj(v) &&
    v.schemaVersion === 1 &&
    nonEmptyStr(v.id) &&
    typeof v.title === "string" &&
    (v.terminology === "US" || v.terminology === "UK") &&
    optStr(v.description) &&
    (v.difficulty === undefined ||
      DIFFICULTIES.includes(v.difficulty as Difficulty)) &&
    (v.materials === undefined || isMaterials(v.materials)) &&
    optStr(v.gauge) &&
    optStr(v.finishedSize) &&
    optStr(v.notes) &&
    Array.isArray(v.sections) &&
    v.sections.every(isSection)
  );
}

/** Problems that make a project unusable, as readable messages. Empty when fine. */
export function projectProblems(v: unknown): string[] {
  if (!isProject(v)) return ["not a valid crochet project (schemaVersion 1)"];
  const problems: string[] = [];
  if (v.sections.length === 0) problems.push("has no sections");
  const seen = new Set<string>();
  for (const id of [
    ...v.sections.map((s) => s.id),
    ...v.sections.flatMap((s) => s.steps.map((st) => st.id)),
  ]) {
    if (seen.has(id)) problems.push(`duplicate id "${id}"`);
    seen.add(id);
  }
  return problems;
}

export function isProgress(v: unknown): v is Progress {
  return (
    isObj(v) &&
    nonEmptyStr(v.projectId) &&
    typeof v.updatedAt === "string" &&
    optStr(v.currentStepId) &&
    isObj(v.done) &&
    Object.values(v.done).every(
      (n) => typeof n === "number" && Number.isInteger(n) && n >= 0,
    )
  );
}

export function isProjectList(v: unknown): v is Project[] {
  return Array.isArray(v) && v.every(isProject);
}

export function isSettings(v: unknown): v is Settings {
  return (
    isObj(v) &&
    optStr(v.lastProjectId) &&
    (v.wakeLock === undefined || typeof v.wakeLock === "boolean")
  );
}
