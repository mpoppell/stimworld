/* ChipGroup (molecule)
   For: a named set of things to turn on and off, such as working days or phones.
   Remember: onPick gives the one that was pressed. Whoever uses it works out the new list. */
import { Chip } from "../atoms/Chip";
import { Label } from "../atoms/Label";
import styles from "./ChipGroup.module.css";

export type ChipGroupProps = { title: string; choices: { value: string; text: string }[]; chosen: string[]; icon?: string; onPick: (value: string) => void };

export function ChipGroup({ title, choices, chosen, icon, onPick }: ChipGroupProps) {
  return (
    <div className={styles.group} role="group" aria-label={title}>
      <Label>{title}</Label>
      <div className={styles.chips}>{choices.map((c) => <Chip key={c.value} icon={icon} pressed={chosen.includes(c.value)} onClick={() => onPick(c.value)}>{c.text}</Chip>)}</div>
    </div>
  );
}
