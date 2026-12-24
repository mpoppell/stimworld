/* Tabs (molecule)
   For: switching between the pages of the side panel.
   Remember: for choosing how one page looks, use Choices. */
import styles from "./Tabs.module.css";

export type TabsProps = { label: string; tabs: (readonly [string, string])[]; value: string; onPick: (value: string) => void };

export function Tabs({ label, tabs, value, onPick }: TabsProps) {
  return (
    <div className={styles.tabs} role="tablist" aria-label={label}>
      {tabs.map(([v, text]) => <button key={v} type="button" role="tab" data-tab={v} aria-selected={v === value} onClick={() => onPick(v)}>{text}</button>)}
    </div>
  );
}
