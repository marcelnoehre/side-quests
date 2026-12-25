import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { moveItem } from "../../lib/order";
import type { Section } from "../../types";
import styles from "./SectionOrder.module.css";

type Props = {
  sections: Section[];
  isSectionDone: (section: Section) => boolean;
  onReorder: (ids: string[]) => void;
};

type Drag = { from: number; to: number; dy: number; height: number };

/** Distance from the top/bottom of the window where dragging scrolls the page. */
const SCROLL_EDGE = 80;
const SCROLL_SPEED = 9;
const ROW_GAP = 6;

/** Sections as a list to rearrange: drag the handle, or use the arrow buttons. */
export function SectionOrder({ sections, isSectionDone, onReorder }: Props) {
  const list = useRef<HTMLOListElement>(null);
  const [drag, setDrag] = useState<Drag>();
  const [message, setMessage] = useState("");
  const stopDrag = useRef<() => void>(undefined);

  useEffect(() => () => stopDrag.current?.(), []);

  const move = (from: number, to: number) => {
    if (to < 0 || to >= sections.length || to === from) return;
    onReorder(moveItem(sections, from, to).map((s) => s.id));
    setMessage(
      `${sections[from].title} moved to position ${to + 1} of ${sections.length}`,
    );
  };

  // Rows only shift visually while dragging; the new order is applied on release.
  const startDrag = (e: ReactPointerEvent<HTMLElement>, from: number) => {
    if (e.button !== 0 || !e.isPrimary || !list.current || stopDrag.current)
      return;
    e.preventDefault();
    const { pointerId } = e;
    const rows = Array.from(list.current.children, (el) => {
      const r = el.getBoundingClientRect();
      return { mid: r.top + window.scrollY + r.height / 2, height: r.height };
    });
    const startY = e.clientY + window.scrollY;
    let clientY = e.clientY;
    let to = from;

    const update = () => {
      const dy = clientY + window.scrollY - startY;
      const mid = rows[from].mid + dy;
      to = rows.filter((r, i) => i !== from && r.mid < mid).length;
      setDrag({ from, to, dy, height: rows[from].height + ROW_GAP });
    };

    let frame = 0;
    const autoScroll = () => {
      const before = window.scrollY;
      if (clientY < SCROLL_EDGE) window.scrollBy(0, -SCROLL_SPEED);
      else if (clientY > window.innerHeight - SCROLL_EDGE)
        window.scrollBy(0, SCROLL_SPEED);
      if (window.scrollY !== before) update();
      frame = requestAnimationFrame(autoScroll);
    };

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      clientY = ev.clientY;
      update();
    };
    const stop = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
      stopDrag.current = undefined;
      setDrag(undefined);
    };
    const onUp = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      stop();
      move(from, to);
    };
    const onCancel = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) stop();
    };
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") stop();
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
    frame = requestAnimationFrame(autoScroll);
    stopDrag.current = stop;
    update();
  };

  const offset = (i: number) => {
    if (!drag) return 0;
    if (i === drag.from) return drag.dy;
    if (i > drag.from && i <= drag.to) return -drag.height;
    if (i < drag.from && i >= drag.to) return drag.height;
    return 0;
  };

  return (
    <>
      <ol
        ref={list}
        className={`${styles.list} ${drag ? styles.dragging : ""}`}
        style={{ gap: ROW_GAP }}
      >
        {sections.map((section, i) => {
          const done = isSectionDone(section);
          const y = offset(i);
          return (
            <li
              key={section.id}
              className={`${styles.row} ${drag?.from === i ? styles.lifted : ""}`}
              style={y ? { transform: `translateY(${y}px)` } : undefined}
            >
              <span
                className={styles.handle}
                aria-hidden="true"
                title="Drag to move"
                onPointerDown={(e) => startDrag(e, i)}
              >
                ⠿
              </span>
              <span className={styles.title}>
                {section.title}
                {done && <span className={styles.done}> ✓ done</span>}
              </span>
              <button
                type="button"
                className={styles.arrow}
                aria-label={`Move ${section.title} up`}
                aria-disabled={i === 0}
                onClick={() => move(i, i - 1)}
              >
                ↑
              </button>
              <button
                type="button"
                className={styles.arrow}
                aria-label={`Move ${section.title} down`}
                aria-disabled={i === sections.length - 1}
                onClick={() => move(i, i + 1)}
              >
                ↓
              </button>
            </li>
          );
        })}
      </ol>
      <p className="visually-hidden" aria-live="polite">
        {message}
      </p>
    </>
  );
}
