/* Finder (organism)
   For: searching the tasks on this page, showing only some of them, and choosing their order.
   Remember: filters and order fold into one button, which says what's on. The order is remembered on this device. */
import { Button } from "../atoms/Button";
import { Chip } from "../atoms/Chip";
import { Icon } from "../atoms/Icon";
import { Segments } from "../atoms/Segments";
import { FILTERS, SORTS } from "../state/names";
import { boxes } from "../state/quick";
import { saved } from "../state/saved";
import { changed, useStore } from "../state/store";
import styles from "./Finder.module.css";

export function Finder() {
  const { ui } = useStore();
  const set = (change: Partial<typeof ui>) => { Object.assign(ui, change); if (change.sort) saved.set("sw.sort", change.sort); changed(); };
  const open = Boolean(ui.filtersOpen);
  const active = [ui.filter !== "all" && FILTERS.find(([v]) => v === ui.filter)?.[1], ui.sort !== "mine" && `by ${SORTS.find(([v]) => v === ui.sort)?.[1].toLowerCase()}`].filter(Boolean);
  return (
    <>
      <div className={styles.find}>
        <label className={styles.search}>
          <Icon name="search" /><span className="sr">Search</span>
          <input ref={(input) => { boxes.search = input; }} type="search" autoComplete="off" placeholder="Search tasks (Ctrl+K for everything)"
            value={ui.search} onChange={(e) => set({ search: e.target.value })} />
        </label>
        <button type="button" className={`${styles.button} ${active.length ? styles.on : ""}`} aria-expanded={open} aria-controls="filter-panel"
          title={active.length ? "Change what's shown and its order" : "Show only some tasks, or change their order"} onClick={() => set({ filtersOpen: !open })}>
          <Icon name="filter_list" size={18} />{active.length ? active.join(", ") : "Filter and sort"}<Icon name={open ? "expand_less" : "expand_more"} size={18} />
        </button>
      </div>
      {open && (
        <div id="filter-panel" className={styles.panel}>
          <div className={styles.row}>
            <span className={styles.label}>Show</span>
            <div className={styles.chips} role="group" aria-label="Show">
              {FILTERS.map(([value, text]) => <Chip key={value} pressed={ui.filter === value} onClick={() => set({ filter: value })}>{text}</Chip>)}
            </div>
          </div>
          <div className={styles.row}>
            <span className={styles.label}>Order</span>
            <Segments label="Order" size="small" choices={SORTS.map(([value, text]) => ({ value, text }))} value={ui.sort} onPick={(sort) => set({ sort })} />
          </div>
          {active.length > 0 && <div><Button kind="text" onClick={() => set({ filter: "all", sort: "mine" })}>Show all, my order</Button></div>}
        </div>
      )}
    </>
  );
}
