/* TreeRow (molecule)
   For: a line in the Blueprint's tree. Pressing it opens it up, and pressing its name goes to it.
   Remember: goes in a <ul role="tree">, or in another TreeRow's `inside`. `depth` is how far in it is, from 0. */
import type { CSSProperties, KeyboardEvent, ReactNode } from "react";
import { Icon } from "../atoms/Icon";
import { IconTile, type IconTileProps } from "../atoms/IconTile";
import styles from "./TreeRow.module.css";

export type TreeRowProps = Pick<IconTileProps, "icon" | "tone"> & {
  name: string;
  /** What kind of thing it is, as the icon's tooltip. */
  kind: string;
  note?: string;
  depth: number;
  open: boolean;
  /** Not here, or not any more, so its name is quieter. */
  quiet?: boolean;
  /** Tags, counts and buttons at the end. */
  end?: ReactNode;
  onOpen: () => void;
  onToggle: () => void;
  /** About it, once it's open. */
  children?: ReactNode;
  /** The TreeRows inside it, once it's open. */
  inside?: ReactNode[];
};

export function TreeRow({ name, kind, icon, tone, note, depth, open, quiet, end, onOpen, onToggle, children, inside }: TreeRowProps) {
  const key = (e: KeyboardEvent) => {
    if ((e.key !== "Enter" && e.key !== " ") || e.target !== e.currentTarget) return;
    e.preventDefault();
    onToggle();
  };
  return (
    <li role="treeitem" aria-expanded={open} aria-label={name} style={{ "--depth": depth } as CSSProperties}>
      <div className={styles.row} tabIndex={0} onKeyDown={key} onClick={(e) => { if (!(e.target as Element).closest("button")) onToggle(); }}>
        <span className={styles.arrow}><Icon name={open ? "expand_more" : "chevron_right"} size={20} /></span>
        <IconTile icon={icon} tone={tone} title={kind} />
        <button type="button" className={`${styles.name} ${tone === "primary" ? styles.strong : ""} ${quiet ? styles.quiet : ""}`} title={`Open ${name}`} onClick={onOpen}>
          {name}{note && <small>{note}</small>}
        </button>
        {end}
      </div>
      {children && <div className={styles.about}>{children}</div>}
      {inside && inside.length > 0 && <ul role="group" className={styles.inside}>{inside}</ul>}
    </li>
  );
}
