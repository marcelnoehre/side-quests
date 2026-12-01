import type { Project } from "../types";
import { fileBaseName, toJson, toMarkdown, toTxt } from "./format";

export type ExportFormat = "txt" | "md" | "json";

const FORMATS: Record<
  ExportFormat,
  { ext: string; mime: string; render: (p: Project) => string }
> = {
  txt: { ext: ".txt", mime: "text/plain", render: toTxt },
  md: { ext: ".md", mime: "text/markdown", render: toMarkdown },
  json: { ext: ".crochet.json", mime: "application/json", render: toJson },
};

export function downloadProject(project: Project, format: ExportFormat): void {
  const { ext, mime, render } = FORMATS[format];
  const blob = new Blob([render(project)], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileBaseName(project) + ext;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
