/* Resupply (organism)
   For: which medicines run out first, soonest at the top, with when each runs out, when the pharmacy can give you more, and when it needs a new script.
   Remember: medicines without a tracked supply aren't listed. onOpen goes to the medicine's card. */
import { Help } from "../atoms/Help";
import { Tag } from "../atoms/Tag";
import { dateText, pickupText, supplyTone } from "../state/health";
import { todayIso } from "../state/dates";
import type { Medicine } from "../state/types";
import styles from "./Resupply.module.css";

export function Resupply({ medicines, onOpen }: { medicines: Medicine[]; onOpen?: (m: Medicine) => void }) {
  const tracked = medicines.filter((m) => m.runs_out).sort((a, b) => (a.runs_out ?? "").localeCompare(b.runs_out ?? ""));
  return (
    <section className={styles.box}>
      <h3 className={styles.title}>Running out</h3>
      {!tracked.length && <Help>No medicine has its supply tracked yet.</Help>}
      <ul>
        {tracked.map((m) => (
          <li key={m.id}>
            <button type="button" className={styles.row} onClick={onOpen && (() => onOpen(m))}>
              <span className={styles.what}><strong>{m.name}</strong><small>{`Runs out ${dateText(m.runs_out)}${m.pickup_from ? ` · pharmacy: ${pickupText(m.pickup_from, todayIso()).toLowerCase()}` : ""}${m.script_by ? ` · new script by ${dateText(m.script_by)}` : ""}`}</small></span>
              {m.days_left != null && <Tag tone={supplyTone(m.days_left) === "calm" ? undefined : supplyTone(m.days_left) as "low" | "urgent"}>{`${m.days_left} days`}</Tag>}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
