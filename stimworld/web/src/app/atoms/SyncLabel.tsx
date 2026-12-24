/* SyncLabel (atom)
   For: a field's name when what's in it also goes to another app: by itself, or when you press Sync.
   Remember: give `app` for one that waits to be sent, and leave it out for Home Assistant, which gets it as you edit. */
import { Icon } from "./Icon";
import styles from "./SyncLabel.module.css";

export function SyncLabel({ text, app }: { text: string; app?: string }) {
  if (!app) return <span className={styles.label} title={`${text} syncs to Home Assistant as you edit`}>{text}<Icon name="sync" size={14} /></span>;
  return <span className={styles.label} title={`Goes to ${app} when you press Sync to ${app} (Ctrl+S)`}>{text}<span className={styles.app} aria-hidden="true">{app}</span></span>;
}
