/** A small screen for the parts of the valley that float over the picture: they stay inside it, where they'd be on a real one. */
import type { ReactNode } from "react";
import styles from "./Screen.module.css";

export function Screen({ wide = 380, tall = 120, children }: { wide?: number; tall?: number; children: ReactNode }) {
  return <div className={styles.screen} style={{ width: wide, height: tall }}>{children}</div>;
}
