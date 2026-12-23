/* Dot (atom)
   For: the round spot of colour that stands for a stream, or for Home or Work.
   Remember: colour alone says nothing to some people, so always put the name beside it. */
import styles from "./Dot.module.css";

export type DotProps = {
  /** A stream's own colour. */
  colour?: string;
  /** Or whose it is. */
  context?: string;
  size?: 6 | 8 | 10 | 12;
};

export function Dot({ colour, context, size = 8 }: DotProps) {
  const own = context === "home" || context === "work" ? styles[context] : "";
  return <span className={`${styles.dot} ${styles[`s${size}`]} ${own}`} style={colour ? { background: colour } : undefined} />;
}
