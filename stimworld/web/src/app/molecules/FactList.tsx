/* FactList (molecule)
   For: short facts about one thing, each a name and what it is.
   Remember: they're only for reading. To change them, use fields. */
import { Fragment, type ReactNode } from "react";
import styles from "./FactList.module.css";

export function FactList({ facts }: { facts: { name: string; value: ReactNode }[] }) {
  return <dl className={styles.facts}>{facts.map((f) => <Fragment key={f.name}><dt>{f.name}</dt><dd>{f.value}</dd></Fragment>)}</dl>;
}
