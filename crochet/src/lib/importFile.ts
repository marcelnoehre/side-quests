import type { Project } from "../types";
import { newProjectId } from "./ids";
import { parseDocument } from "./parse";
import { projectProblems } from "./validate";

export type ImportResult =
  { ok: true; project: Project } | { ok: false; error: string };

/**
 * Read an imported file: `.crochet.json` / `.json` as a Project, anything else as the
 * text notation. Gives the project a fresh id when `idTaken` says it clashes.
 */
export function importText(
  name: string,
  text: string,
  idTaken: (id: string) => boolean,
): ImportResult {
  let project: Project;
  if (/\.json$/i.test(name)) {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      return { ok: false, error: `${name} is not valid JSON.` };
    }
    const problems = projectProblems(data);
    if (problems.length)
      return { ok: false, error: `${name}: ${problems.join(", ")}.` };
    project = data as Project;
  } else {
    const title = name
      .replace(/\.[^.]+$/, "")
      .replace(/[-_]+/g, " ")
      .trim();
    project = parseDocument(text, title || "Imported project");
    if (project.sections.every((s) => s.steps.length === 0))
      return { ok: false, error: `${name} has no steps.` };
  }
  if (idTaken(project.id)) project = { ...project, id: newProjectId() };
  return { ok: true, project };
}
