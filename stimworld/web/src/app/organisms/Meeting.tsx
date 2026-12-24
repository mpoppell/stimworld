/* Meeting (organism)
   For: a meeting that something is connected to, whether or not it's in the calendar yet.
   Remember: one that isn't booked gets matched to a calendar event here. A single calendar event opens Event instead. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Label } from "../atoms/Label";
import { Dialog } from "../molecules/Dialog";
import { PickList } from "../molecules/PickList";
import { type AgendaEvent } from "../state/types";
import { eventWhen } from "../state/agenda";
import { useAnswers } from "../state/answers";
import { act } from "../state/api";
import type { MeetingAnswer } from "../state/connect";
import { closeDialog, type DialogProps, openDialog } from "../state/dialogs";
import { Ends } from "./Ends";

export function Meeting({ id }: DialogProps["meeting"]) {
  const [answers, again] = useAnswers<MeetingAnswer>([`api/meetings/${id}`]);
  if (!answers) return null;
  const { meeting, suggestions, connections } = answers[0], every = Boolean(meeting.series_key);
  const itIs = (event: AgendaEvent) => act("POST", `api/meetings/${id}/match`, { event_id: event.id, every }, `${meeting.title} is ${event.title}`).then(again, () => {});
  const foot = <>
    <Button kind="text" icon="account_tree" onClick={() => openDialog("outline", { from: { kind: "meeting", id } })}>Show all</Button>
    <Button kind="tonal" icon="add_link" onClick={() => openDialog("connect", { from: { kind: "meeting", id, title: meeting.title }, then: () => openDialog("meeting", { id }) })}>Connect</Button>
  </>;
  return (
    <Dialog title={meeting.title} onClose={closeDialog} foot={foot}>
      <Help>{[meeting.sub, every && "Every one"].filter(Boolean).join(" · ")}</Help>
      {suggestions.length > 0 && (
        <section>
          <Label>Is this it?</Label>
          <PickList picks={suggestions.map((e) => ({ key: e.id, icon: "event", text: e.title, note: eventWhen(e), onPick: () => itIs(e) }))} />
        </section>
      )}
      <Ends entries={connections} onChange={again} />
    </Dialog>
  );
}
