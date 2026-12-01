export type Terminology = "US" | "UK";

export type Difficulty = "beginner" | "easy" | "intermediate" | "advanced";

export const DIFFICULTIES: Difficulty[] = [
  "beginner",
  "easy",
  "intermediate",
  "advanced",
];

export type Step = {
  /** Stable id; never derived from the index or the text. */
  id: string;
  /** "Rnd 3", "Row 12" */
  label?: string;
  /** "*sc 1, inc* x6" */
  text: string;
  /** Stitches at the end of the step, the "(18)" in patterns. */
  stitchCount?: number;
  /** "Rnds 10-15: sc around" is one step with repeat 6. */
  repeat?: number;
  note?: string;
};

export type Section = {
  id: string;
  title: string;
  steps: Step[];
};

export type Materials = {
  yarn?: string;
  hook?: string;
  other?: string[];
};

export type Project = {
  schemaVersion: 1;
  id: string;
  title: string;
  description?: string;
  difficulty?: Difficulty;
  terminology: Terminology;
  materials?: Materials;
  gauge?: string;
  finishedSize?: string;
  notes?: string;
  sections: Section[];
};

export type Progress = {
  projectId: string;
  /** stepId -> repetitions done (1 for normal steps). */
  done: Record<string, number>;
  currentStepId?: string;
  updatedAt: string;
};

export type Settings = {
  lastProjectId?: string;
  wakeLock?: boolean;
};
