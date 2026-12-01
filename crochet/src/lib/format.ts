import { usedAbbreviations } from "../data/abbreviations";
import type { Project, Step } from "../types";

/** A label that the parser will read back with the same repeat count. */
type StepLike = Omit<Step, "id">;

function labelFor(step: StepLike): string | undefined {
  if (!step.label)
    return step.repeat && step.repeat > 1 ? `Rep x${step.repeat}` : undefined;
  const single = /^(rnd|round|row|r)s?\.?\s*(\d+)$/i.exec(step.label);
  if (single && step.repeat && step.repeat > 1) {
    const from = Number(single[2]);
    return `${single[1]}s ${from}-${from + step.repeat - 1}`;
  }
  return step.label;
}

export function formatStep(step: StepLike): string {
  const label = labelFor(step);
  const count = step.stitchCount !== undefined ? ` (${step.stitchCount})` : "";
  const line = `${label ? `${label}: ` : ""}${step.text}${count}`;
  const notes = step.note ? step.note.split("\n").map((n) => `\n> ${n}`) : [];
  return line + notes.join("");
}

/** The step notation only (what the editor's text tab shows). Ids are not needed. */
export function formatSteps(
  sections: { title: string; steps: StepLike[] }[],
): string {
  return sections
    .map((s) => [`# ${s.title}`, ...s.steps.map(formatStep)].join("\n"))
    .join("\n\n");
}

const indent = (text: string) => text.split("\n").join("\n  ");

function headerLines(p: Project): string[] {
  const lines = [`Title: ${p.title}`, `Terminology: ${p.terminology}`];
  if (p.difficulty) lines.push(`Difficulty: ${p.difficulty}`);
  if (p.materials?.yarn) lines.push(`Yarn: ${p.materials.yarn}`);
  if (p.materials?.hook) lines.push(`Hook: ${p.materials.hook}`);
  if (p.materials?.other?.length)
    lines.push(`Other materials: ${p.materials.other.join("; ")}`);
  if (p.gauge) lines.push(`Gauge: ${p.gauge}`);
  if (p.finishedSize) lines.push(`Finished size: ${p.finishedSize}`);
  if (p.description) lines.push(`Description: ${indent(p.description)}`);
  if (p.notes) lines.push(`Notes: ${indent(p.notes)}`);
  return lines;
}

function allTexts(p: Project): string[] {
  return p.sections.flatMap((s) => s.steps.map((st) => st.text));
}

/** Plain text export. Readable on its own and re-importable with parseDocument. */
export function toTxt(p: Project): string {
  const abbrs = usedAbbreviations(allTexts(p), p.terminology);
  const parts = [headerLines(p).join("\n")];
  if (abbrs.length) {
    const width = Math.max(...abbrs.map((a) => a.abbr.length));
    parts.push(
      [
        `// Abbreviations (${p.terminology} terms)`,
        ...abbrs.map((a) => `//   ${a.abbr.padEnd(width)}  ${a.meaning}`),
      ].join("\n"),
    );
  }
  parts.push(formatSteps(p.sections));
  return parts.join("\n\n") + "\n";
}

const mdEscape = (s: string) => s.replace(/([\\`*_[\]<>|])/g, "\\$1");

/** Markdown export for notes apps and GitHub. Not meant for re-import. */
export function toMarkdown(p: Project): string {
  const out: string[] = [`# ${mdEscape(p.title)}`];
  if (p.description) out.push(mdEscape(p.description));

  const facts: [string, string | undefined][] = [
    ["Terminology", `${p.terminology} terms`],
    ["Difficulty", p.difficulty],
    ["Yarn", p.materials?.yarn],
    ["Hook", p.materials?.hook],
    ["Other materials", p.materials?.other?.join(", ")],
    ["Gauge", p.gauge],
    ["Finished size", p.finishedSize],
  ];
  out.push(
    facts
      .filter(([, v]) => v)
      .map(([k, v]) => `- **${k}:** ${mdEscape(v!)}`)
      .join("\n"),
  );
  if (p.notes) out.push(`## Notes\n\n${mdEscape(p.notes)}`);

  const abbrs = usedAbbreviations(allTexts(p), p.terminology);
  if (abbrs.length) {
    out.push(
      [
        "## Abbreviations",
        "",
        "| Abbr. | Meaning |",
        "| --- | --- |",
        ...abbrs.map((a) => `| ${mdEscape(a.abbr)} | ${mdEscape(a.meaning)} |`),
      ].join("\n"),
    );
  }

  for (const s of p.sections) {
    const steps = s.steps.map((st) => {
      const label = labelFor(st);
      const count = st.stitchCount !== undefined ? ` (${st.stitchCount})` : "";
      const note = st.note
        ? `\n  ${mdEscape(st.note).split("\n").join("\n  ")}`
        : "";
      return `- [ ] ${label ? `**${mdEscape(label)}:** ` : ""}${mdEscape(st.text)}${count}${note}`;
    });
    out.push([`## ${mdEscape(s.title)}`, "", ...steps].join("\n"));
  }
  return out.join("\n\n") + "\n";
}

export function toJson(p: Project): string {
  return JSON.stringify(p, null, 2) + "\n";
}

export function fileBaseName(p: Project): string {
  const slug = p.title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "crochet-project";
}
