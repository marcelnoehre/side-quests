import { describe, expect, it } from "vitest";
import { devSample } from "../data/dev-sample";
import { toJson, toTxt } from "./format";
import { importText } from "./importFile";

const never = () => false;

describe("importText", () => {
  it("imports a project file as is", () => {
    const r = importText("a.crochet.json", toJson(devSample), never);
    expect(r).toEqual({ ok: true, project: devSample });
  });

  it("gives a fresh id on clash", () => {
    const r = importText(
      "a.crochet.json",
      toJson(devSample),
      (id) => id === devSample.id,
    );
    expect(r.ok && r.project.id).not.toBe(devSample.id);
  });

  it("rejects broken JSON and wrong shapes", () => {
    expect(importText("a.json", "{", never)).toEqual({
      ok: false,
      error: "a.json is not valid JSON.",
    });
    expect(importText("a.json", "{}", never).ok).toBe(false);
  });

  it("imports text, using the file name as fallback title", () => {
    const r = importText("my_little-ball.txt", "Rnd 1: 6 sc in MR (6)", never);
    expect(r.ok && r.project.title).toBe("my little ball");
    const full = importText("x.txt", toTxt(devSample), never);
    expect(full.ok && full.project.title).toBe(devSample.title);
  });

  it("rejects text without steps", () => {
    expect(importText("x.txt", "\n\n", never).ok).toBe(false);
  });
});
