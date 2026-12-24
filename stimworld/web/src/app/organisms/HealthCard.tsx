/* HealthCard (organism)
   For: in Settings, copying your Wellbeing data into Stimworld, when it was last copied, and the side-by-side week: whether Stimworld plans the same doses as Wellbeing.
   Remember: it's a copy until Wellbeing is switched off, so copying again replaces it. Only Everything accounts see Settings. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { ButtonRow } from "../molecules/ButtonRow";
import { act } from "../state/api";
import { dateText, sideBySide, type CompareDay } from "../state/health";
import { useAnswers } from "../state/answers";
import { useStore } from "../state/store";
import styles from "./HealthCard.module.css";
import { SettingsCard } from "./SettingsCard";

type CopyStatus = { status: { at: string; counts: Record<string, number> } | null; compare?: { days: Record<string, CompareDay> } | null };

export function HealthCard() {
  const { S } = useStore();
  const [answers] = useAnswers<CopyStatus>(["api/health/copy"], S.change, { quiet: true });
  const status = answers?.[0]?.status;
  const when = status ? new Date(status.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : null;
  const logged = status ? (status.counts.entries ?? 0) : 0;
  const week = sideBySide(answers?.[0]?.compare?.days ?? {});
  return (
    <SettingsCard name="health" title="Health" summary={when ? `Copied from Wellbeing ${when}` : "Not copied from Wellbeing yet"}>
      <Help>Wellbeing is moving into Stimworld. Until it's switched off, Stimworld keeps a copy of your log and copies it again every 10 minutes. Wellbeing still sends your reminders.</Help>
      {status && <Help small>{`Last copy: ${logged} logged entries, ${status.counts.trackers ?? 0} trackers, ${status.counts.doses ?? 0} doses.`}</Help>}
      {week.total > 0 && <>
        <Help small>{`Side by side: Stimworld plans the same doses as Wellbeing, without sending anything. ${week.matched} of ${week.total} days matched.`}</Help>
        <ul className={styles.days}>
          {week.lines.map((l) => <li key={l.day}><strong>{dateText(l.day)}</strong> {l.text}{l.details.map((d) => <small key={d}>{d}</small>)}</li>)}
        </ul>
      </>}
      <ButtonRow>
        <Button kind="tonal" icon="sync" onClick={() => act("POST", "api/health/copy", undefined, "Copied your Wellbeing data")}>{status ? "Copy again" : "Copy from Wellbeing"}</Button>
      </ButtonRow>
    </SettingsCard>
  );
}
