import { describe, expect, it } from "vitest";
import { devSample } from "../data/dev-sample";
import type { Project } from "../types";
import {
  advance,
  afterReorder,
  back,
  currentStep,
  emptyProgress,
  flatSteps,
  fraction,
  hasStarted,
  isFinished,
  jumpTo,
  toggleStep,
} from "./progress";

const now = new Date("2026-12-01T10:00:00Z");
const p = devSample;
const start = emptyProgress(p.id, now);

function advanceTimes(n: number, from = start) {
  let prog = from;
  for (let i = 0; i < n; i++) prog = advance(p, prog, now);
  return prog;
}

describe("afterReorder", () => {
  const swapped = { ...p, sections: [...p.sections].reverse() };

  it("goes to the new first section when the current one isn't started", () => {
    const prog = afterReorder(swapped, jumpTo(start, "st-1", now), now);
    expect(currentStep(swapped, prog)?.id).toBe("st-6");
  });

  it("stays in a started section, then continues with the skipped one", () => {
    let prog = afterReorder(swapped, advanceTimes(1), now);
    expect(currentStep(swapped, prog)?.id).toBe("st-2");
    while (currentStep(swapped, prog)?.sectionId === p.sections[0].id)
      prog = advance(swapped, prog, now);
    expect(currentStep(swapped, prog)?.id).toBe("st-6");
  });
});

describe("progress", () => {
  it("flattens steps across sections in order", () => {
    const steps = flatSteps(p);
    expect(steps.map((s) => s.id)).toEqual([
      "st-1",
      "st-2",
      "st-3",
      "st-4",
      "st-5",
      "st-6",
      "st-7",
    ]);
    expect(steps[5].sectionTitle).toBe("Finishing");
  });

  it("starts at the first step", () => {
    expect(currentStep(p, start)?.id).toBe("st-1");
    expect(hasStarted(start)).toBe(false);
  });

  it("advances through normal steps", () => {
    const prog = advanceTimes(2);
    expect(prog.done).toEqual({ "st-1": 1, "st-2": 1 });
    expect(currentStep(p, prog)?.id).toBe("st-3");
    expect(hasStarted(prog)).toBe(true);
  });

  it("counts repeat steps before moving on", () => {
    let prog = advanceTimes(5); // st-1..4 + first repetition of st-5
    expect(prog.done["st-5"]).toBe(1);
    expect(currentStep(p, prog)?.id).toBe("st-5");
    prog = advance(p, prog, now);
    expect(prog.done["st-5"]).toBe(2);
    expect(currentStep(p, prog)?.id).toBe("st-6");
  });

  it("goes back one repetition, then into the previous step", () => {
    let prog = advanceTimes(5);
    prog = back(p, prog, now);
    expect(prog.done["st-5"]).toBeUndefined();
    expect(currentStep(p, prog)?.id).toBe("st-5");
    prog = back(p, prog, now);
    expect(prog.done["st-4"]).toBeUndefined();
    expect(currentStep(p, prog)?.id).toBe("st-4");
  });

  it("does nothing going back from the very start", () => {
    expect(back(p, start, now)).toEqual(start);
  });

  it("computes the fraction from repetitions", () => {
    // 6 normal steps + one repeat-2 step = 8 repetitions
    expect(fraction(p, start)).toBe(0);
    expect(fraction(p, advanceTimes(4))).toBe(4 / 8);
    expect(fraction(p, advanceTimes(8))).toBe(1);
  });

  it("finishes and stays on the last step", () => {
    const prog = advanceTimes(8);
    expect(isFinished(p, prog)).toBe(true);
    expect(currentStep(p, prog)?.id).toBe("st-7");
    expect(advance(p, prog, now).done).toEqual(prog.done);
  });

  it("after jumping ahead, continues with the first unfinished step after it", () => {
    let prog = jumpTo(start, "st-6", now);
    prog = advance(p, prog, now);
    expect(currentStep(p, prog)?.id).toBe("st-7");
    prog = advance(p, prog, now);
    // wraps around to the skipped steps
    expect(currentStep(p, prog)?.id).toBe("st-1");
  });

  it("toggles a whole step", () => {
    const st5 = flatSteps(p)[4];
    const prog = toggleStep(start, st5, now);
    expect(prog.done["st-5"]).toBe(2);
    expect(toggleStep(prog, st5, now).done["st-5"]).toBeUndefined();
  });

  it("ignores progress for steps that no longer exist", () => {
    const edited: Project = {
      ...p,
      sections: p.sections.map((s) => ({
        ...s,
        steps: s.steps.filter((st) => st.id !== "st-2"),
      })),
    };
    const prog = { ...advanceTimes(2), currentStepId: "st-2" };
    expect(currentStep(edited, prog)?.id).toBe("st-3");
    expect(fraction(edited, prog)).toBe(1 / 7);
    // data for the removed step is kept, not deleted
    expect(prog.done["st-2"]).toBe(1);
  });

  it("handles empty sections and projects without steps", () => {
    const empty: Project = {
      ...p,
      sections: [{ id: "s", title: "Empty", steps: [] }],
    };
    const prog = emptyProgress(empty.id, now);
    expect(currentStep(empty, prog)).toBeUndefined();
    expect(fraction(empty, prog)).toBe(0);
    expect(isFinished(empty, prog)).toBe(false);
    expect(advance(empty, prog, now)).toBe(prog);
    expect(back(empty, prog, now)).toBe(prog);
  });
});
