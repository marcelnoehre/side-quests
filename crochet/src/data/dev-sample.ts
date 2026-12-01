import type { Project } from "../types";

/**
 * Tiny sample for development and tests only. Never part of the production build
 * (see src/data/projects.ts). Real projects live in src/data/projects/*.crochet.json.
 */
export const devSample: Project = {
  schemaVersion: 1,
  id: "dev-sample-flat-circle",
  title: "Sample: flat circle",
  description: "A small flat circle to try the app with. Dev builds only.",
  difficulty: "beginner",
  terminology: "US",
  materials: {
    yarn: "Any worsted weight cotton",
    hook: "4.0 mm",
    other: ["Tapestry needle"],
  },
  finishedSize: "About 9 cm across",
  notes:
    "Worked in joined rounds. The stitch count is in brackets at the end of each round.",
  sections: [
    {
      id: "s-circle",
      title: "Circle",
      steps: [
        {
          id: "st-1",
          label: "R1",
          text: "6 SC in MR",
          stitchCount: 6,
        },
        {
          id: "st-2",
          label: "R2",
          text: "CH, 6 INC, SLST",
          stitchCount: 12,
        },
        {
          id: "st-3",
          label: "R3",
          text: "CH, 6(SC INC), SLST",
          stitchCount: 18,
        },
        {
          id: "st-4",
          label: "R4",
          text: "CH, 6(2 SC INC), SLST",
          stitchCount: 24,
        },
        {
          id: "st-5",
          label: "R5-6",
          text: "CH, 24 SC BLO, SLST",
          stitchCount: 24,
          repeat: 2,
        },
      ],
    },
    {
      id: "s-finish",
      title: "Finishing",
      steps: [
        { id: "st-6", text: "Fasten off and weave in the ends." },
        {
          id: "st-7",
          text: "Block flat if needed.",
          note: "Steam lightly, don't press acrylic.",
        },
      ],
    },
  ],
};
