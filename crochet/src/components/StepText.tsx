import { describeAbbr, tokenize } from "../data/abbreviations";
import type { Abbreviation } from "../data/abbreviations";
import type { Terminology } from "../types";
import styles from "./StepText.module.css";

type Props = {
  text: string;
  terminology: Terminology;
  /**
   * Called when an abbreviation is clicked. The abbreviations stay plain text for
   * assistive tech (they usually sit inside a clickable step); keyboard users get the
   * same information from the abbreviation list in the project details.
   */
  onAbbr?: (abbr: Abbreviation) => void;
};

export function StepText({ text, terminology, onAbbr }: Props) {
  return (
    <>
      {tokenize(text, terminology).map((tok, i) => {
        const abbr = tok.abbr;
        if (!abbr) return <span key={i}>{tok.text}</span>;
        return (
          <abbr
            key={i}
            title={describeAbbr(abbr)}
            className={styles.abbr}
            onClick={
              onAbbr &&
              ((e) => {
                e.stopPropagation();
                onAbbr(abbr);
              })
            }
          >
            {tok.text}
          </abbr>
        );
      })}
    </>
  );
}
