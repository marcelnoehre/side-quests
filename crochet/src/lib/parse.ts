import { DEFAULT_TERMINOLOGY } from "../config";
import { DIFFICULTIES } from "../types";
import type { Difficulty, Project, Section, Step, Terminology } from "../types";
import { newId, newProjectId } from "./ids";

/**
 * Text notation, one step per line (see AGENTS.md):
 *
 *   # Head                          new section
 *   Rnd 1: 6 sc in MR (6)           label, text, stitch count
 *   Rnds 3-5: sc around (12)        range in the label -> repeat 3
 *   Rep x4: dc across               unlabeled step repeated 4 times
 *   > leave a long tail             note for the step above
 *   // comment                      ignored
 *   anything else                   a step with only text
 *
 * The parser never drops a line that has content.
 */

export const DEFAULT_SECTION_TITLE = "Pattern";

const LABEL_RE =
  /^((?:rnds?|rounds?|rows?|r)\.?\s*(\d+)(?:\s*[-–]\s*(\d+))?)\s*[:.)]\s*(.*)$/i;
const REPEAT_RE = /^rep(?:eat)?\s*x?\s*(\d+)\s*(?:x|times)?\s*:\s*(.*)$/i;
const COUNT_RE = /\s*[([]\s*(\d+)\s*(?:sts?|stitches)?\s*[)\]]\s*\.?\s*$/i;

export type ParsedStep = Omit<Step, "id">;
export type ParsedSection = { title: string; steps: ParsedStep[] };

function parseStepLine(line: string): ParsedStep {
  let rest = line;
  const step: ParsedStep = { text: "" };

  const label = LABEL_RE.exec(rest);
  if (label) {
    step.label = label[1].trim();
    const from = Number(label[2]);
    const to = label[3] ? Number(label[3]) : from;
    if (to > from) step.repeat = to - from + 1;
    rest = label[4];
  } else {
    const rep = REPEAT_RE.exec(rest);
    if (rep && Number(rep[1]) >= 1) {
      if (Number(rep[1]) > 1) step.repeat = Number(rep[1]);
      rest = rep[2];
    }
  }

  const count = COUNT_RE.exec(rest);
  if (count && count.index > 0) {
    step.stitchCount = Number(count[1]);
    rest = rest.slice(0, count.index);
  }

  step.text = rest.trim();
  return step;
}

/** Parse the step part of the notation into sections (without ids). */
export function parseSteps(text: string): ParsedSection[] {
  const sections: ParsedSection[] = [];
  let current: ParsedSection | undefined;

  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("//")) continue;

    const heading = /^#+\s*(.*)$/.exec(line);
    if (heading) {
      current = {
        title: heading[1].trim() || DEFAULT_SECTION_TITLE,
        steps: [],
      };
      sections.push(current);
      continue;
    }

    if (!current) {
      current = { title: DEFAULT_SECTION_TITLE, steps: [] };
      sections.push(current);
    }

    const note = /^>\s*(.*)$/.exec(line);
    const last = current.steps[current.steps.length - 1];
    if (note && last) {
      last.note = last.note ? `${last.note}\n${note[1]}` : note[1];
      continue;
    }

    current.steps.push(parseStepLine(note ? note[1] : line));
  }

  return sections;
}

const stepKey = (s: ParsedStep) =>
  [s.label ?? "", s.text, s.stitchCount ?? "", s.repeat ?? ""].join("\u0000");

/**
 * Give parsed sections ids, reusing the ids of `previous` so that editing a project
 * keeps its progress:
 *   1. an identical step keeps its id
 *   2. otherwise a step with the same label (a fixed typo in the text) keeps its id
 *   3. otherwise an unlabeled step at the same position replacing an unlabeled one
 *   4. otherwise a new id
 * Sections keep their id when the title matches, else by position.
 */
export function assignIds(
  parsed: ParsedSection[],
  previous?: Section[],
): Section[] {
  const prevSteps = previous?.flatMap((s) => s.steps) ?? [];
  const used = new Set<string>();
  const take = (step: Step | undefined) => {
    if (!step || used.has(step.id)) return undefined;
    used.add(step.id);
    return step.id;
  };

  // Pass 1: exact matches, so they win over label matches.
  const flat = parsed.flatMap((s) => s.steps);
  const ids: (string | undefined)[] = flat.map((st) =>
    take(prevSteps.find((p) => !used.has(p.id) && stepKey(p) === stepKey(st))),
  );
  // Pass 2: label matches.
  flat.forEach((st, i) => {
    if (ids[i] || !st.label) return;
    ids[i] = take(
      prevSteps.find((p) => !used.has(p.id) && p.label === st.label),
    );
  });
  // Pass 3: unlabeled at the same position.
  flat.forEach((st, i) => {
    if (ids[i] || st.label) return;
    const p = prevSteps[i];
    if (p && !p.label) ids[i] = take(p);
  });

  const usedSections = new Set<string>();
  let k = 0;
  return parsed.map((section, si) => {
    const prev =
      previous?.find(
        (p) => !usedSections.has(p.id) && p.title === section.title,
      ) ??
      (previous?.[si] && !usedSections.has(previous[si].id)
        ? previous[si]
        : undefined);
    if (prev) usedSections.add(prev.id);
    return {
      id: prev?.id ?? newId(),
      title: section.title,
      steps: section.steps.map((st) => ({ id: ids[k++] ?? newId(), ...st })),
    };
  });
}

const HEADER_KEYS = {
  title: "title",
  terminology: "terminology",
  difficulty: "difficulty",
  yarn: "yarn",
  hook: "hook",
  "other materials": "other",
  gauge: "gauge",
  "finished size": "finishedSize",
  description: "description",
  notes: "notes",
} as const;

type HeaderField = (typeof HEADER_KEYS)[keyof typeof HEADER_KEYS];

/**
 * Parse a full .txt document: an optional header of `Key: value` lines (continuation
 * lines indented by two spaces), then the step notation.
 */
export function parseDocument(
  text: string,
  fallbackTitle = "Imported project",
): Project {
  const lines = text.split(/\r?\n/);
  const header: Partial<Record<HeaderField, string>> = {};
  let i = 0;
  let lastField: HeaderField | undefined;

  for (; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) {
      lastField = undefined;
      continue;
    }
    if (line.trim().startsWith("//")) continue;
    if (lastField && /^ {2}/.test(line)) {
      header[lastField] =
        `${header[lastField] ?? ""}\n${line.slice(2)}`.replace(/^\n/, "");
      continue;
    }
    const m = /^([A-Za-z ]+):\s*(.*)$/.exec(line);
    const field = m
      ? HEADER_KEYS[m[1].trim().toLowerCase() as keyof typeof HEADER_KEYS]
      : undefined;
    if (!m || !field) break;
    header[field] = m[2].trim();
    lastField = field;
  }

  const terminology: Terminology =
    header.terminology?.toUpperCase() === "UK" ? "UK" : DEFAULT_TERMINOLOGY;
  const difficulty = header.difficulty?.toLowerCase() as Difficulty | undefined;
  const other = header.other
    ?.split(/[;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

  const sections = assignIds(parseSteps(lines.slice(i).join("\n")));
  const project: Project = {
    schemaVersion: 1,
    id: newProjectId(),
    title: header.title || fallbackTitle,
    terminology,
    sections: sections.length
      ? sections
      : [{ id: newId(), title: DEFAULT_SECTION_TITLE, steps: [] }],
  };
  if (header.description) project.description = header.description;
  if (difficulty && DIFFICULTIES.includes(difficulty))
    project.difficulty = difficulty;
  if (header.yarn || header.hook || other?.length) {
    project.materials = {};
    if (header.yarn) project.materials.yarn = header.yarn;
    if (header.hook) project.materials.hook = header.hook;
    if (other?.length) project.materials.other = other;
  }
  if (header.gauge) project.gauge = header.gauge;
  if (header.finishedSize) project.finishedSize = header.finishedSize;
  if (header.notes) project.notes = header.notes;
  return project;
}
