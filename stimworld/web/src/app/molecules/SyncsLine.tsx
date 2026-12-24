/* SyncsLine (molecule)
   For: the line under a task's title that says which other apps it goes to or came from.
   Remember: each app's own words say what goes across. They show when it's pointed at. */
import { Fragment } from "react";
import type { Sync } from "../state/types";
import styles from "./SyncsLine.module.css";

const names = (syncs: Sync[]) => syncs.map((s, n) => <Fragment key={s.app}>{n > 0 && ", "}<span className={styles.app} title={s.what} tabIndex={0}>{s.app}</span></Fragment>);

export function SyncsLine({ syncs }: { syncs: Sync[] }) {
  const to = syncs.filter((s) => s.how !== "in"), from = syncs.filter((s) => s.how === "in");
  if (!syncs.length) return null;
  return <small className={styles.line}>{to.length > 0 && <>Syncs: {names(to)}</>}{to.length > 0 && from.length > 0 && " · "}{from.length > 0 && <>From: {names(from)}</>}</small>;
}
