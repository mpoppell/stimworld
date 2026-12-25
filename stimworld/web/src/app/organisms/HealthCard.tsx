/* HealthCard (organism)
   For: in Settings, copying your Wellbeing data into Stimworld, the side-by-side days (whether Stimworld plans the same doses as Wellbeing), taking over or handing back, and switching Wellbeing off.
   Remember: until Stimworld takes over, health.db is a copy and copying again replaces it. Taking over early asks once more first. Only Everything accounts see Settings. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { ButtonRow } from "../molecules/ButtonRow";
import { act } from "../state/api";
import { useState } from "react";
import { dateText, sideBySide, takeoverText, type CompareDay, type HealthOwner } from "../state/health";
import { useAnswers } from "../state/answers";
import { useStore } from "../state/store";
import styles from "./HealthCard.module.css";
import { SettingsCard } from "./SettingsCard";

type CopyStatus = { status: { at: string; counts: Record<string, number> } | null; compare?: { days: Record<string, CompareDay> } | null };

export function HealthCard() {
  const { S } = useStore();
  const [answers] = useAnswers<CopyStatus | HealthOwner>(["api/health/copy", "api/health/owner"], S.change, { quiet: true });
  const [sure, setSure] = useState(false), [sureOff, setSureOff] = useState(false);
  const status = (answers?.[0] as CopyStatus | undefined)?.status;
  const owner = (answers?.[1] as HealthOwner | undefined)?.state ? answers![1] as HealthOwner : undefined;  // the gallery's made-up answers have none
  const take = owner && takeoverText(owner), owned = owner?.state.owner === "stimworld";
  const when = status ? new Date(status.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : null;
  const logged = status ? (status.counts.entries ?? 0) : 0;
  const week = sideBySide((answers?.[0] as CopyStatus | undefined)?.compare?.days ?? {});
  return (
    <SettingsCard name="health" title="Health" summary={owned ? "Stimworld has your health log" : when ? `Copied from Wellbeing ${when}` : "Not copied from Wellbeing yet"}>
      {!owned && <Help>Wellbeing is moving into Stimworld. Until Stimworld takes over, it keeps a copy of your log and copies it again every 10 minutes. Wellbeing still sends your reminders.</Help>}
      {take && <Help>{take.text}</Help>}
      {status && <Help small>{`Last copy: ${logged} logged entries, ${status.counts.trackers ?? 0} trackers, ${status.counts.doses ?? 0} doses.`}</Help>}
      {!owned && week.total > 0 && <>
        <Help small>{`Side by side: Stimworld plans the same doses as Wellbeing, without sending anything. ${week.matched} of ${week.total} days matched.`}</Help>
        <ul className={styles.days}>
          {week.lines.map((l) => <li key={l.day}><strong>{dateText(l.day)}</strong> {l.text}{l.details.map((d) => <small key={d}>{d}</small>)}</li>)}
        </ul>
      </>}
      <ButtonRow>
        {take?.button === "take" && <Button kind="filled" icon="favorite" onClick={() => act("POST", "api/health/takeover", {}, "Stimworld has your health log now")}>Take over from Wellbeing</Button>}
        {take?.button === "early" && status && (sure
          ? <Button kind="filled" icon="favorite" onClick={() => act("POST", "api/health/takeover", { confirm_early: true }, "Stimworld has your health log now")}>Yes, take over now</Button>
          : <Button kind="text" onClick={() => setSure(true)}>Take over early</Button>)}
        {take?.button === "back" && <Button kind="outlined" icon="undo" onClick={() => act("POST", "api/health/handback", undefined, "Wellbeing has your health log again")}>Hand back to Wellbeing</Button>}
        {take?.switchOff && (sureOff
          ? <Button kind="filled" icon="delete" onClick={() => { setSureOff(false); act("POST", "api/health/switch-off", undefined, "Wellbeing is switched off"); }}>Yes, switch Wellbeing off</Button>
          : <Button kind="text" onClick={() => setSureOff(true)}>Switch off Wellbeing</Button>)}
        {!owned && <Button kind="tonal" icon="sync" onClick={() => act("POST", "api/health/copy", undefined, "Copied your Wellbeing data")}>{status ? "Copy again" : "Copy from Wellbeing"}</Button>}
      </ButtonRow>
      {sureOff && take?.switchOff && <Help small>This backs Wellbeing up, then removes it with its Home Assistant entities. Its dashboard card becomes the Health card, and the Awake switch carries on from Stimworld under the same name. Hand back ends.</Help>}
      {sure && take?.button === "early" && <Help small>The side-by-side check hasn't matched for 2 days yet. Wellbeing stops sending reminders as soon as Stimworld takes over.</Help>}
    </SettingsCard>
  );
}
