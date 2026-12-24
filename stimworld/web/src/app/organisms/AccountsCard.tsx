/* AccountsCard (organism)
   For: in Settings, each Home Assistant account that has opened Stimworld, and what it may see: Everything, only what's Assigned to it, or Nothing.
   Remember: a new account starts at Nothing, and the server won't lower the last Everything account. */
import { Help } from "../atoms/Help";
import { Segments } from "../atoms/Segments";
import { LEVELS } from "../state/access";
import { act } from "../state/api";
import { useStore } from "../state/store";
import type { Account } from "../state/types";
import styles from "./AccountsCard.module.css";
import { SettingsCard } from "./SettingsCard";

const SAY: Record<Account["level"], string> = { everything: "sees everything", assigned: "sees what's assigned to it", nothing: "sees nothing" };

export function AccountsCard() {
  const { S } = useStore();
  const accounts = S.accounts ?? [], me = S.viewer?.user_id;
  const waiting = accounts.filter((a) => a.level === "nothing").length;
  return (
    <SettingsCard name="accounts" title="Accounts" summary={waiting ? `${waiting} waiting for access` : `${accounts.length} account${accounts.length === 1 ? "" : "s"}`}>
      <Help>Each Home Assistant account appears here the first time it opens Stimworld. Nothing belongs to anyone: choose what each account sees.</Help>
      <div className={styles.list}>
        {accounts.map((a) => (
          <div key={a.user_id} className={styles.row}>
            <span className={styles.name}>{a.name || a.user_id}{a.user_id === me ? " (you)" : ""}<span className={styles.say}>{SAY[a.level]}</span></span>
            <Segments label={`What ${a.name || a.user_id} sees`} size="small" choices={LEVELS.map(([value, text]) => ({ value, text }))} value={a.level}
              onPick={(level) => act("PATCH", `api/accounts/${encodeURIComponent(a.user_id)}`, { level }, `${a.name || a.user_id} ${SAY[level as Account["level"]]}`)} />
          </div>
        ))}
      </div>
      <Help small>Home Assistant itself (its Tasks list, sensors and Assist) is seen by every account, so it never shows anything marked Health.</Help>
    </SettingsCard>
  );
}
