import { projectProblems } from "../lib/validate";
import type { Project } from "../types";
import { devSample } from "./dev-sample";

/**
 * Predefined projects: every src/data/projects/*.crochet.json, exported from the editor
 * by the owner and committed. Invalid files are skipped with a console error (the test
 * in projects.test.ts makes them fail CI first).
 */
const files = import.meta.glob<unknown>("./projects/*.crochet.json", {
  eager: true,
  import: "default",
});

export type BundledFile = { path: string; data: unknown };

export const bundledFiles: BundledFile[] = Object.entries(files).map(
  ([path, data]) => ({
    path,
    data,
  }),
);

/** Validate and sort bundled files; `extra` (the dev sample) is appended unless its id is taken. */
export function loadBundled(
  entries: BundledFile[],
  extra: Project[] = [],
): Project[] {
  const out: Project[] = [];
  const ids = new Set<string>();
  for (const { path, data } of entries) {
    const problems = projectProblems(data);
    const project = data as Project;
    if (problems.length === 0 && ids.has(project.id))
      problems.push(`id "${project.id}" used twice`);
    if (problems.length) {
      console.error(`Skipping ${path}: ${problems.join(", ")}`);
      continue;
    }
    ids.add(project.id);
    out.push(project);
  }
  out.sort((a, b) => a.title.localeCompare(b.title));
  for (const p of extra) if (!ids.has(p.id)) out.push(p);
  return out;
}

// `import.meta.env.DEV` is a build-time constant, so the sample is dropped from
// production bundles.
export const bundledProjects: Project[] = loadBundled(
  bundledFiles,
  import.meta.env.DEV ? [devSample] : [],
);
