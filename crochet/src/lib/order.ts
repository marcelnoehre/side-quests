import type { Project, Section } from "../types";

/**
 * The personal working order of a project's sections: a list of section ids, stored
 * apart from the project so that library projects can be rearranged too.
 */

export function isOrder(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((id) => typeof id === "string");
}

/** Move one item so that it ends up at index `to`. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from === to || !(from in list) || !(to in list)) return list;
  const out = [...list];
  const [item] = out.splice(from, 1);
  out.splice(to, 0, item);
  return out;
}

/**
 * The project with its sections in the stored order. Ids that no longer exist are
 * ignored; sections the order doesn't know (added later) go after the section they
 * follow in the pattern, so nothing is ever hidden.
 */
export function applyOrder(project: Project, order: string[]): Project {
  if (order.length === 0) return project;
  const byId = new Map(project.sections.map((s) => [s.id, s]));
  const sections: Section[] = [];
  for (const id of new Set(order)) {
    const section = byId.get(id);
    if (section) sections.push(section);
  }
  project.sections.forEach((section, i) => {
    if (sections.includes(section)) return;
    const before = project.sections[i - 1];
    sections.splice(before ? sections.indexOf(before) + 1 : 0, 0, section);
  });
  return { ...project, sections };
}

/** True when the sections both versions have are in a different sequence. */
export function sectionsReordered(a: Project, b: Project): boolean {
  const inA = new Set(a.sections.map((s) => s.id));
  const inB = new Set(b.sections.map((s) => s.id));
  const idsA = a.sections.map((s) => s.id).filter((id) => inB.has(id));
  const idsB = b.sections.map((s) => s.id).filter((id) => inA.has(id));
  return idsA.some((id, i) => id !== idsB[i]);
}
