/* PlaceLine (molecule)
   For: one line of the side panel that opens something: its name, a few words about it, and an arrow or a star.
   Remember: a task with a button to finish it is a TaskLine, which has this inside. */
import styles from "./PlaceLine.module.css";

export type PlaceLineProps = {
  title: string; about: string;
  /** Which place or task it opens, such as "clinic" or "task:12". */
  placeKey: string;
  onOpen: (placeKey: string) => void;
  /** What shows at the end: an arrow, a star for what's in focus, or nothing. */
  end?: "arrow" | "star";
  /** Greyed, because it's finished. */
  done?: boolean;
};

export function PlaceLine({ title, about, placeKey, onOpen, end, done }: PlaceLineProps) {
  return (
    <button type="button" className={styles.line} data-key={placeKey} onClick={() => onOpen(placeKey)}>
      <span className={`${styles.words} ${done ? styles.done : ""}`}>{title}<small>{about}</small></span>
      {end === "star" && <span className={styles.star} aria-label="In focus">★</span>}
      {end === "arrow" && <span className={styles.arrow} aria-hidden="true">›</span>}
    </button>
  );
}
