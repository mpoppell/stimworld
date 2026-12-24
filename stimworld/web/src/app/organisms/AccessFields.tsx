/* AccessFields (organism)
   For: on an open task, place or thing: who it's assigned to, and whether it's marked Health.
   Remember: only Everything accounts see this. A Health item never shows through a connection, only to whoever it's assigned to. */
import { Help } from "../atoms/Help";
import { Switch } from "../atoms/Switch";
import { ChipGroup } from "../molecules/ChipGroup";
import { full } from "../state/access";
import { act } from "../state/api";
import { toggled } from "../state/settings";
import { useStore } from "../state/store";
import styles from "./AccessFields.module.css";

export type AccessFieldsProps = { kind: "task" | "thing"; id: number; title: string; assigned: string[]; health: boolean };

export function AccessFields({ kind, id, title, assigned, health }: AccessFieldsProps) {
  const accounts = (useStore().S.accounts ?? []).filter((a) => a.level !== "everything");
  if (!full()) return null;
  return (
    <div className={styles.fields}>
      {accounts.length > 0
        ? <ChipGroup title="Assigned to" icon="person" choices={accounts.map((a) => ({ value: a.user_id, text: a.name || a.user_id }))} chosen={assigned}
            onPick={(user) => act("POST", "api/assign", { kind, id, accounts: toggled(assigned, user) })} />
        : <Help small>Assign it to someone once their Home Assistant account has opened Stimworld, and you've given it Assigned in Settings.</Help>}
      <Switch label="Health" on={health} onChange={(on) => act("POST", "api/health", { kind, id, health: on }, on ? `${title} is marked Health` : `${title} isn't marked Health`)} />
      {health && <Help small>Shows only to Everything accounts and whoever it's assigned to, never through a connection, and never in Home Assistant.</Help>}
    </div>
  );
}
