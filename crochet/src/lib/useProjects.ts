import { useCallback, useMemo } from "react";
import { STORAGE_KEYS } from "../config";
import { bundledProjects } from "../data/projects";
import type { Project } from "../types";
import { remove } from "./storage";
import { useStored } from "./useStored";
import { isProjectList } from "./validate";

const noProjects = (): Project[] => [];

export type ProjectEntry = { project: Project; custom: boolean };

export function useProjects() {
  const [custom, setCustom] = useStored(
    STORAGE_KEYS.customProjects,
    isProjectList,
    noProjects,
  );

  const bundledIds = useMemo(
    () => new Set(bundledProjects.map((p) => p.id)),
    [],
  );

  /** Custom projects that are now also bundled (exported and committed). */
  const shadowed = useMemo(
    () => custom.filter((p) => bundledIds.has(p.id)),
    [custom, bundledIds],
  );

  const entries: ProjectEntry[] = useMemo(
    () => [
      ...bundledProjects.map((project) => ({ project, custom: false })),
      ...custom
        .filter((p) => !bundledIds.has(p.id))
        .map((project) => ({ project, custom: true })),
    ],
    [custom, bundledIds],
  );

  const find = useCallback(
    (id: string) => entries.find((e) => e.project.id === id),
    [entries],
  );

  const saveCustom = useCallback(
    (project: Project) =>
      setCustom((list) => {
        const i = list.findIndex((p) => p.id === project.id);
        return i === -1
          ? [...list, project]
          : list.map((p, j) => (j === i ? project : p));
      }),
    [setCustom],
  );

  /** Remove a custom project. Its progress and working order are removed too unless `keepProgress`. */
  const deleteCustom = useCallback(
    (id: string, keepProgress = false) => {
      setCustom((list) => list.filter((p) => p.id !== id));
      remove(STORAGE_KEYS.draft(id));
      if (!keepProgress) {
        remove(STORAGE_KEYS.progress(id));
        remove(STORAGE_KEYS.order(id));
      }
    },
    [setCustom],
  );

  const idTaken = useCallback(
    (id: string) => bundledIds.has(id) || custom.some((p) => p.id === id),
    [bundledIds, custom],
  );

  return { entries, shadowed, find, saveCustom, deleteCustom, idTaken };
}
