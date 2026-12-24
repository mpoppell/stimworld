/* ClinicNote (panel)
   For: the note above the clinic when a dose is due.
   Remember: it does the same as the reminder on your phone. noteSpot moves it with the view. */
import { useValley } from "../world/changes";
import { DATA } from "../world/day";
import { select } from "../world/select";
import { Panel } from "../atoms/Panel";
import { PanelButton } from "../atoms/PanelButton";
import { Actions } from "../molecules/Actions";
import styles from "./ClinicNote.module.css";
import { setNote } from "./noteSpot";
import { snoozeDose, takeDose } from "./wellbeing";

export function ClinicNote() {
  useValley();
  const due = DATA.doses.filter((x) => x.due && !x.taken), x = due[0];
  if (!x) return null;
  return ( // a new key makes it flash again when what's due changes
    <Panel key={due.map((d) => d.name + d.at).join()} ref={setNote} id="clinicNote" className={styles.note} role="status" aria-live="polite">
      <b>{x.name}{x.amount ? ` ${x.amount}` : ""} is due</b>
      <small>{x.at}{due.length > 1 ? `, and ${due.length - 1} more due` : ""}</small>
      <Actions kind="joined">
        <PanelButton kind="main" size="small" data-take="" onClick={() => takeDose(x.tracker)}>Taken</PanelButton>
        {x.reminder && <PanelButton size="small" data-snooze="" title="Snooze 15 minutes" onClick={() => snoozeDose(x)}>Snooze</PanelButton>}
        <PanelButton size="small" data-see="" onClick={() => select("clinic")}>Clinic</PanelButton>
      </Actions>
    </Panel>
  );
}
