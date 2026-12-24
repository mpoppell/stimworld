/* Toolbar (organism)
   For: what sits above a page of tasks: adding one, and finding them.
   Remember: a phone keeps it out of the way until you press + or are searching, so the tasks get the screen. */
import { useQuick } from "../state/quick";
import { useStore } from "../state/store";
import { Finder } from "./Finder";
import { QuickAdd } from "./QuickAdd";
import styles from "./Toolbar.module.css";

export function Toolbar() {
  const { ui } = useStore();
  const { open: adding } = useQuick();
  const finding = ui.toolsOpen || ui.filtersOpen || ui.search || ui.filter !== "all" || ui.sort !== "mine";
  const look = [styles.toolbar, adding && styles.adding, finding && styles.finding].filter(Boolean).join(" ");
  return (
    <div className={look} role="search" aria-label="Add and find tasks">
      <div className={styles.add}><QuickAdd /></div>
      <div className={styles.find}><Finder /></div>
    </div>
  );
}
