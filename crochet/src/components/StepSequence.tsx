import { Fragment } from "react";
import type { Abbreviation } from "../data/abbreviations";
import { parseInstruction, stitchName } from "../lib/stitches";
import type { StitchItem, TextItem } from "../lib/stitches";
import type { Terminology } from "../types";
import { StepText } from "./StepText";
import styles from "./StepSequence.module.css";

type Props = {
  text: string;
  terminology: Terminology;
  onAbbr?: (abbr: Abbreviation) => void;
};

/**
 * A step's instructions as a sequence: every stitch (or repeat) is its own bold piece,
 * in order, with a quiet arrow between them. Steps without stitches ("Fasten off") are
 * shown as written. Hidden punctuation keeps the text readable for screen readers
 * ("CH, 6(SC INC), SLST").
 */
export function StepSequence({ text, terminology, onAbbr }: Props) {
  const ins = parseInstruction(text, terminology);
  if (!ins.items.some((i) => i.kind !== "text"))
    return <StepText text={text} terminology={terminology} onAbbr={onAbbr} />;

  const words = (t: string) => (
    <StepText text={t} terminology={terminology} onAbbr={onAbbr} />
  );

  const simple = (item: StitchItem | TextItem) => {
    if (item.kind === "text")
      return <span className={styles.plain}>{words(item.text)}</span>;
    const name = stitchName(item.st) + (item.mod ? ` ${item.mod}` : "");
    return (
      <span className={styles.stitch}>
        {item.n > 1 && (
          <span className={styles.times}>
            {item.n}
            <span aria-hidden="true">×</span>
            <span className="visually-hidden"> </span>
          </span>
        )}
        {words(name)}
        {item.around && <span className={styles.plain}> around</span>}
      </span>
    );
  };

  return (
    <span className={styles.seq}>
      {ins.items.map((item, i) => (
        // The arrow sticks to the piece before it, so a wrapped line never starts with one.
        <span key={i} className={styles.piece}>
          {item.kind === "rep" ? (
            <span className={styles.rep}>
              <span className={styles.times}>
                {item.times}
                <span aria-hidden="true">×</span>
              </span>
              <span className={styles.group}>
                <span className="visually-hidden">(</span>
                {item.items.map((inner, j) => (
                  <Fragment key={j}>
                    {j > 0 && <span className="visually-hidden"> </span>}
                    {simple(inner)}
                  </Fragment>
                ))}
                <span className="visually-hidden">)</span>
              </span>
            </span>
          ) : (
            simple(item)
          )}
          {i < ins.items.length - 1 && (
            <span className={styles.sep}>
              <span className="visually-hidden">, </span>
              <span aria-hidden="true">›</span>
            </span>
          )}
        </span>
      ))}
      {ins.inMR && <span className={styles.plain}>in {words("MR")}</span>}
    </span>
  );
}
