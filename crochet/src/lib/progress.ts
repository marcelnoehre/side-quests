import type { Progress, Project, Section, Step } from "../types";

export type FlatStep = Step & {
  sectionId: string;
  sectionTitle: string;
  index: number;
};

export function flatSteps(project: Project): FlatStep[] {
  const out: FlatStep[] = [];
  for (const section of project.sections as Section[]) {
    for (const step of section.steps) {
      out.push({
        ...step,
        sectionId: section.id,
        sectionTitle: section.title,
        index: out.length,
      });
    }
  }
  return out;
}

export const required = (step: Step) => step.repeat ?? 1;

export function emptyProgress(projectId: string, now = new Date()): Progress {
  return { projectId, done: {}, updatedAt: now.toISOString() };
}

export function doneCount(progress: Progress, step: Step): number {
  return Math.min(progress.done[step.id] ?? 0, required(step));
}

export function isDone(progress: Progress, step: Step): boolean {
  return doneCount(progress, step) >= required(step);
}

/**
 * The step to show as current: the stored one if it still exists, otherwise the
 * first step that is not done. Undefined when there are no steps.
 */
export function currentStep(
  project: Project,
  progress: Progress,
): FlatStep | undefined {
  const steps = flatSteps(project);
  const stored = steps.find((s) => s.id === progress.currentStepId);
  if (stored) return stored;
  return steps.find((s) => !isDone(progress, s)) ?? steps[steps.length - 1];
}

function touch(
  progress: Progress,
  patch: Partial<Progress>,
  now: Date,
): Progress {
  return { ...progress, ...patch, updatedAt: now.toISOString() };
}

/**
 * Count one repetition of the current step. When the step is complete, moves on to
 * the next step that isn't done.
 */
export function advance(
  project: Project,
  progress: Progress,
  now = new Date(),
): Progress {
  const steps = flatSteps(project);
  const cur = currentStep(project, progress);
  if (!cur) return progress;
  const count = Math.min(doneCount(progress, cur) + 1, required(cur));
  const done = { ...progress.done, [cur.id]: count };
  let currentStepId = cur.id;
  if (count >= required(cur)) {
    const after = steps
      .slice(cur.index + 1)
      .find((s) => !isDone({ ...progress, done }, s));
    const next = after ?? steps.find((s) => !isDone({ ...progress, done }, s));
    currentStepId = next?.id ?? cur.id;
  }
  return touch(progress, { done, currentStepId }, now);
}

/**
 * Undo one repetition. If the current step has nothing counted, go to the previous
 * step and undo its last repetition.
 */
export function back(
  project: Project,
  progress: Progress,
  now = new Date(),
): Progress {
  const steps = flatSteps(project);
  const cur = currentStep(project, progress);
  if (!cur) return progress;
  const target = doneCount(progress, cur) > 0 ? cur : steps[cur.index - 1];
  if (!target) return progress;
  const count = Math.max(doneCount(progress, target) - 1, 0);
  const done = { ...progress.done };
  if (count === 0) delete done[target.id];
  else done[target.id] = count;
  return touch(progress, { done, currentStepId: target.id }, now);
}

export function jumpTo(
  progress: Progress,
  stepId: string,
  now = new Date(),
): Progress {
  return touch(progress, { currentStepId: stepId }, now);
}

/**
 * After the sections were rearranged: stay in a section that is already started,
 * otherwise continue with the first open step of the new order.
 */
export function afterReorder(
  project: Project,
  progress: Progress,
  now = new Date(),
): Progress {
  const cur = currentStep(project, progress);
  const section = project.sections.find((s) => s.id === cur?.sectionId);
  if (
    !section ||
    (section.steps.some((s) => doneCount(progress, s) > 0) &&
      section.steps.some((s) => !isDone(progress, s)))
  )
    return progress;
  return touch(progress, { currentStepId: undefined }, now);
}

/** Toggle a whole step done / not done, without moving the current step. */
export function toggleStep(
  progress: Progress,
  step: Step,
  now = new Date(),
): Progress {
  const done = { ...progress.done };
  if (isDone(progress, step)) delete done[step.id];
  else done[step.id] = required(step);
  return touch(progress, { done }, now);
}

/** Done repetitions over required repetitions, 0..1. Unknown step ids are ignored. */
export function fraction(project: Project, progress: Progress): number {
  const steps = flatSteps(project);
  const total = steps.reduce((sum, s) => sum + required(s), 0);
  if (total === 0) return 0;
  const done = steps.reduce((sum, s) => sum + doneCount(progress, s), 0);
  return done / total;
}

export function isFinished(project: Project, progress: Progress): boolean {
  const steps = flatSteps(project);
  return steps.length > 0 && steps.every((s) => isDone(progress, s));
}

export function hasStarted(progress: Progress | undefined): boolean {
  return !!progress && Object.values(progress.done).some((n) => n > 0);
}
