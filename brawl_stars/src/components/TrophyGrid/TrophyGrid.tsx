import {
  forwardRef,
  Fragment,
  memo,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react";
import type { CSSProperties } from "react";
import { STEP } from "../../config.ts";
import {
  fillFraction,
  stepGoal,
  stepIndex,
  stepStart,
} from "../../lib/buckets.ts";
import { stepColor, stepInk } from "../../lib/colors.ts";
import type { Divider, PushGoal } from "../../lib/stats.ts";
import type { Brawler, BrawlerMeta } from "../../types.ts";
import styles from "./TrophyGrid.module.css";

type Column = { step: number; color: string; ink: string };

type Props = {
  /** The brawlers selected for the goal, already sorted. */
  brawlers: readonly Brawler[];
  /** Locked brawlers to list at the top; empty to hide them. */
  locked: readonly BrawlerMeta[];
  columns: number;
  /** Median trophies across all brawlers; drawn as a guide line. */
  median: number;
  /** The even push, for the goal line's label. */
  push: PushGoal;
  /** Separator lines, keyed by the index in `brawlers` of the row they go before. */
  dividers: ReadonlyMap<number, Divider>;
  caption: string;
};

export type JumpTarget = "goal" | "prestige";

export type TrophyGridHandle = {
  /**
   * Scroll the goal line, or the next prestige line below the current position, to the
   * middle of the grid. After the last prestige line it starts again at the first.
   */
  jumpTo(target: JumpTarget): void;
};

const vars = (values: Record<string, string | number>) =>
  values as CSSProperties;

const percent = (fraction: number) => `${(fraction * 100).toFixed(1)}%`;

const positionInStep = (trophies: number) => (trophies % STEP) / STEP;

let overlayScrollbars: boolean | undefined;

/**
 * True when scrollbars float over the content instead of taking space (Firefox on Linux,
 * macOS). Measured once with an off-screen probe.
 */
function hasOverlayScrollbars(): boolean {
  if (overlayScrollbars === undefined) {
    const probe = document.createElement("div");
    probe.style.cssText =
      "position:absolute;top:-9999px;width:100px;height:100px;overflow:scroll";
    document.body.append(probe);
    overlayScrollbars = probe.offsetWidth === probe.clientWidth;
    probe.remove();
  }
  return overlayScrollbars;
}

export const TrophyGrid = forwardRef<TrophyGridHandle, Props>(
  function TrophyGrid(
    { brawlers, locked, columns, median, push, dividers, caption },
    ref,
  ) {
    const cols = useMemo<Column[]>(
      () =>
        Array.from({ length: columns }, (_, step) => ({
          step,
          color: stepColor(step, columns),
          ink: stepInk(step, columns),
        })),
      [columns],
    );
    const medianStep = stepIndex(median);
    const { goal, remaining, remainingAverage, missingTrophies } = push;
    const medianAt = percent(positionInStep(median));

    // When the grid is wider than the screen, start at the first step that is still in
    // play instead of at columns every brawler has long completed.
    const scroller = useRef<HTMLDivElement>(null);
    const firstOpenStep = brawlers.reduce(
      (min, b) => Math.min(min, stepIndex(b.trophies)),
      Infinity,
    );
    useEffect(() => {
      const el = scroller.current;
      if (!el || !Number.isFinite(firstOpenStep) || firstOpenStep < 2) return;
      const headers = el.querySelectorAll<HTMLElement>("thead th");
      const target = headers[firstOpenStep]; // one completed step stays visible
      if (target) el.scrollLeft = target.offsetLeft - headers[0].offsetWidth;
    }, [firstOpenStep]);

    // On low screens the page scrolls too. Marks when the grid is fully in view, so that
    // swipes move the page until then and the grid's rows only afterwards (see the CSS).
    useEffect(() => {
      const el = scroller.current;
      if (!el) return;
      const observer = new IntersectionObserver(
        ([entry]) => {
          el.toggleAttribute("data-in-view", entry.intersectionRatio >= 0.97);
        },
        { threshold: 0.97 },
      );
      observer.observe(el);
      return () => observer.disconnect();
    }, []);

    // Where a smooth jump is heading until it ends, so a click during the animation
    // moves on from there instead of picking the same line again.
    const jumpingTo = useRef<number>();
    useImperativeHandle(
      ref,
      () => ({
        jumpTo(target) {
          const el = scroller.current;
          if (!el) return;
          const header = el.querySelector("thead")?.offsetHeight ?? 0;
          const visible = el.clientHeight - header;
          const contentTop = el.getBoundingClientRect().top + el.clientTop;
          const maxTop = el.scrollHeight - el.clientHeight;
          const tops = Array.from(
            el.querySelectorAll<HTMLElement>(`tr[data-divider~="${target}"]`),
            (row) => {
              const rect = row.getBoundingClientRect();
              const rowTop = rect.top - contentTop + el.scrollTop;
              const centred = rowTop - header - (visible - rect.height) / 2;
              return Math.round(Math.min(maxTop, Math.max(0, centred)));
            },
          );
          if (tops.length === 0) return;
          const from = jumpingTo.current ?? el.scrollTop;
          const top = tops.find((t) => t > from + 1) ?? tops[0];
          const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)")
            .matches;
          if (smooth && Math.abs(top - el.scrollTop) > 1) {
            jumpingTo.current = top;
            el.addEventListener(
              "scrollend",
              () => {
                jumpingTo.current = undefined;
              },
              { once: true },
            );
          }
          const behavior = smooth ? "smooth" : "auto";
          el.scrollTo({ top, behavior });
          // On low screens the grid itself may be below the fold.
          el.scrollIntoView({ block: "nearest", behavior });
        },
      }),
      [],
    );

    return (
      <div
        ref={scroller}
        className={
          hasOverlayScrollbars()
            ? `${styles.scroller} ${styles.overlayScrollbars}`
            : styles.scroller
        }
        tabIndex={0}
        role="region"
        aria-label="Trophy grid"
      >
        <table
          className={styles.grid}
          style={vars({ "--columns": columns, "--median-at": medianAt })}
        >
          <caption className={styles.caption}>{caption}</caption>
          <colgroup>
            <col className={styles.headCol} />
            {cols.map((col) => (
              <col key={col.step} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th className={styles.corner} scope="col">
                <span className={styles.caption}>Brawler</span>
              </th>
              {cols.map((col) => (
                <th
                  key={col.step}
                  scope="col"
                  className={
                    col.step === medianStep ? styles.median : undefined
                  }
                  aria-label={`${stepStart(col.step)} to ${stepGoal(col.step)} trophies`}
                >
                  <span
                    className={styles.step}
                    style={vars({ "--c": col.color, color: col.ink })}
                  >
                    {stepGoal(col.step)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {locked.map((brawler) => (
              <LockedRow
                key={brawler.id}
                brawler={brawler}
                cols={cols}
                medianStep={medianStep}
              />
            ))}
            {brawlers.map((brawler, index) => {
              const divider = dividers.get(index);
              const isGoal = divider?.goal ?? false;
              const prestige = divider?.prestige ?? [];
              return (
                <Fragment key={brawler.id}>
                  {divider && (
                    <tr
                      className={
                        isGoal
                          ? styles.divider
                          : `${styles.divider} ${styles.prestige}`
                      }
                      data-divider={[
                        isGoal && "goal",
                        prestige.length > 0 && "prestige",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      <td colSpan={columns + 1}>
                        <span className={styles.dividerLabels}>
                          {prestige.map(({ level, trophies }) => (
                            <span
                              key={level}
                              className={`${styles.dividerLabel} ${styles.prestigeLabel}`}
                            >
                              Prestige {level} · {trophies}
                            </span>
                          ))}
                          {isGoal && (
                            <span className={styles.dividerLabel}>
                              Goal {goal} · {remaining} to go · avg{" "}
                              {remainingAverage} · {missingTrophies} missing
                            </span>
                          )}
                        </span>
                      </td>
                    </tr>
                  )}
                  <BrawlerRow
                    brawler={brawler}
                    cols={cols}
                    medianStep={medianStep}
                  />
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  },
);

type RowProps = {
  brawler: Brawler;
  cols: readonly Column[];
  medianStep: number;
};

const BrawlerRow = memo(function BrawlerRow({
  brawler,
  cols,
  medianStep,
}: RowProps) {
  const { name, trophies, highestTrophies, power, winStreak } = brawler;
  const dropped = highestTrophies > trophies;
  const highestStep = stepIndex(highestTrophies);

  return (
    <tr>
      <th scope="row">
        <div className={styles.who}>
          <img
            className={styles.portrait}
            src={brawler.imageUrl}
            alt={name}
            width={34}
            height={34}
            loading="lazy"
          />
          <div className={styles.text}>
            <span className={styles.name}>{name}</span>
            <span className={styles.numbers}>
              <span className={styles.trophies}>{trophies}</span>
              {dropped && (
                <span
                  className={styles.extra}
                  title={`Highest: ${highestTrophies}`}
                >
                  ▲{highestTrophies}
                </span>
              )}
              <span
                className={`${styles.extra} ${styles.power}`}
                title={`Power level ${power}`}
              >
                <span className={styles.caption}>Power </span>
                {power}
              </span>
              {winStreak > 0 && (
                <span
                  className={`${styles.extra} ${styles.streak}`}
                  title={`Win streak: ${winStreak}`}
                >
                  <svg viewBox="0 0 16 16" width={12} height={12} aria-hidden>
                    <path d="M8 .5c.6 2.6 3.9 4.3 3.9 8.1A4 4 0 0 1 8 15.5a4 4 0 0 1-3.9-6.9c.2 1 .8 1.6 1.5 1.9C5.200 7.300 6.100 4.500 8 .5Z" />
                  </svg>
                  <span className={styles.caption}>Win streak </span>
                  {winStreak}
                </span>
              )}
            </span>
          </div>
        </div>
      </th>
      {cols.map((col) => {
        const fraction = fillFraction(trophies, col.step);
        const showTick = dropped && col.step === highestStep;
        const label =
          `${name}: ${stepStart(col.step)}–${stepGoal(col.step)}, at ${trophies}` +
          (showTick ? `, highest ${highestTrophies}` : "");
        const cellClass = [
          styles.cell,
          fraction > 0 && styles.reached,
          fraction > 0 && fraction < 1 && styles.partial,
          showTick && styles.tick,
        ]
          .filter(Boolean)
          .join(" ");
        const cellVars: Record<string, string> = {};
        if (fraction > 0 && fraction < 1)
          cellVars["--fill"] = percent(fraction);
        if (showTick) {
          cellVars["--at"] = percent(positionInStep(highestTrophies));
        }

        return (
          <td
            key={col.step}
            className={col.step === medianStep ? styles.median : undefined}
            style={vars({ "--c": col.color })}
            title={label}
            aria-label={label}
          >
            <div className={cellClass} style={vars(cellVars)} />
          </td>
        );
      })}
    </tr>
  );
});

type LockedRowProps = {
  brawler: BrawlerMeta;
  cols: readonly Column[];
  medianStep: number;
};

const LockedRow = memo(function LockedRow({
  brawler,
  cols,
  medianStep,
}: LockedRowProps) {
  const label = `${brawler.name}: locked`;
  return (
    <tr className={styles.locked}>
      <th scope="row">
        <div className={styles.who}>
          <img
            className={styles.portrait}
            src={brawler.imageUrl}
            alt={brawler.name}
            width={34}
            height={34}
            loading="lazy"
          />
          <div className={styles.text}>
            <span className={styles.name}>{brawler.name}</span>
            <span className={styles.numbers}>Locked</span>
          </div>
        </div>
      </th>
      {cols.map((col) => (
        <td
          key={col.step}
          className={col.step === medianStep ? styles.median : undefined}
          title={label}
          aria-label={label}
        >
          <div className={styles.cell} />
        </td>
      ))}
    </tr>
  );
});
