import type { Suggestion } from "../../lib/suggestions.ts";
import type { Brawler } from "../../types.ts";
import styles from "./PushNext.module.css";

type Props = {
  /** Best pick first. */
  suggestions: readonly Suggestion<Brawler>[];
  /** The goal of the even push. */
  goal: number;
};

export function PushNext({ suggestions, goal }: Props) {
  if (suggestions.length === 0) return null;

  return (
    <section className={styles.pushNext} aria-labelledby="push-next">
      <h2
        id="push-next"
        className={styles.title}
        title={`Brawlers that need the fewest wins in a row to reach the goal of ${goal}`}
      >
        Push next
      </h2>
      <ol className={styles.list}>
        {suggestions.map(({ brawler, missing, wins }) => (
          <li
            key={brawler.id}
            className={styles.item}
            title={`${missing} trophies missing, current win streak: ${brawler.winStreak}`}
          >
            <img
              className={styles.portrait}
              src={brawler.imageUrl}
              alt=""
              width={34}
              height={34}
            />
            <div className={styles.text}>
              <span className={styles.name}>{brawler.name}</span>
              <span className={styles.numbers}>
                {brawler.trophies} → {goal}
              </span>
            </div>
            <span className={styles.wins}>
              {wins} {wins === 1 ? "win" : "wins"}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
