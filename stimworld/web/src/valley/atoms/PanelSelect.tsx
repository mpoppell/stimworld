/* PanelSelect (atom)
   For: choosing one of a list on a panel.
   Remember: "menu" is the settings' own, "card" sits among buttons, and "wide" fills the editor. Put it in a label. */
import styles from "./PanelSelect.module.css";

export type PanelSelectProps = {
  id?: string;
  kind?: "menu" | "card" | "wide";
  choices: { value: string; text: string }[];
  value: string;
  onPick: (value: string) => void;
};

export function PanelSelect({ id, kind = "menu", choices, value, onPick }: PanelSelectProps) {
  return (
    <select id={id} className={styles[kind]} value={value} onChange={(e) => onPick(e.target.value)}>
      {choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.text}</option>)}
    </select>
  );
}
