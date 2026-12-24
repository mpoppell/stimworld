/* HealthCard (organism)
   For: in Settings, copying your Wellbeing data into Stimworld, and when it was last copied.
   Remember: it's a copy until Wellbeing is switched off, so copying again replaces it. Only Everything accounts see Settings. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { ButtonRow } from "../molecules/ButtonRow";
import { act } from "../state/api";
import { useAnswers } from "../state/answers";
import { useStore } from "../state/store";
import { SettingsCard } from "./SettingsCard";

type CopyStatus = { status: { at: string; counts: Record<string, number> } | null };

export function HealthCard() {
  const { S } = useStore();
  const [answers] = useAnswers<CopyStatus>(["api/health/copy"], S.change, { quiet: true });
  const status = answers?.[0]?.status;
  const when = status ? new Date(status.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : null;
  const logged = status ? (status.counts.entries ?? 0) : 0;
  return (
    <SettingsCard name="health" title="Health" summary={when ? `Copied from Wellbeing ${when}` : "Not copied from Wellbeing yet"}>
      <Help>Wellbeing is moving into Stimworld. Until it's switched off, Stimworld keeps a copy of your log, taken when you ask. Wellbeing still sends your reminders.</Help>
      {status && <Help small>{`Last copy: ${logged} logged entries, ${status.counts.trackers ?? 0} trackers, ${status.counts.doses ?? 0} doses.`}</Help>}
      <ButtonRow>
        <Button kind="tonal" icon="sync" onClick={() => act("POST", "api/health/copy", undefined, "Copied your Wellbeing data")}>{status ? "Copy again" : "Copy from Wellbeing"}</Button>
      </ButtonRow>
    </SettingsCard>
  );
}
