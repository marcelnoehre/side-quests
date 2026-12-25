export const SCHEMA_VERSION = 1;
export const STORAGE_PREFIX = "crochet:v1:";
export const DEFAULT_TERMINOLOGY = "US";

export const STORAGE_KEYS = {
  progress: (projectId: string) => `progress:${projectId}`,
  /** Personal working order of the sections (section ids). */
  order: (projectId: string) => `order:${projectId}`,
  customProjects: "custom-projects",
  draft: (projectId: string) => `draft:${projectId}`,
  settings: "settings",
} as const;
