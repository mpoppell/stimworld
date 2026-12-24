/* Event (organism)
   For: a calendar event: what this one is connected to, what every one of it is, and connecting either.
   Remember: the app only remembers an event as a meeting once something connects to it. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Hint } from "../atoms/Hint";
import { Label } from "../atoms/Label";
import { Dialog } from "../molecules/Dialog";
import { eventWhen } from "../state/agenda";
import { useAnswers } from "../state/answers";
import { act } from "../state/api";
import type { MeetingAnswer } from "../state/connect";
import { closeDialog, type DialogProps, openDialog } from "../state/dialogs";
import { useStore } from "../state/store";
import { Ends } from "./Ends";

export function Event({ event: opened }: DialogProps["event"]) {
  const { S } = useStore();
  const event = S.agenda.events.find((e) => e.id === opened.id) ?? opened;  // the fresh one, which knows what it's connected to
  const repeats = Boolean(event.series_meeting) || S.agenda.events.filter((e) => e.series === event.series).length > 1;
  const known = [{ id: event.meeting, name: "This one" }, { id: event.series_meeting, name: "Every one" }].filter((m) => m.id);
  const [answers, again] = useAnswers<MeetingAnswer>(known.map((m) => `api/meetings/${m.id}`));
  if (!answers) return null;
  const lists = known.map((m, n) => ({ ...m, connections: answers[n]?.connections ?? [] })).filter((m) => m.connections.length);
  const connectTo = async (every: boolean) => {
    const out = await act("POST", "api/meetings", { event_id: event.id, every }).catch(() => null);
    if (out?.meeting) openDialog("connect", { from: { kind: "meeting", id: out.meeting.id, title: event.title } });
  };
  const foot = <>
    {repeats && <Button kind="text" icon="add_link" onClick={() => connectTo(false)}>Connect to this one</Button>}
    <Button kind="tonal" icon="add_link" onClick={() => connectTo(repeats)}>{repeats ? "Connect to every one" : "Connect"}</Button>
  </>;
  return (
    <Dialog title={event.title} onClose={closeDialog} foot={foot}>
      <Help>{eventWhen(event)}</Help>
      {lists.map((m) => <section key={m.name}><Label>{m.name}</Label><Ends entries={m.connections} onChange={again} /></section>)}
      {!lists.length && <Hint>Nothing connected to it yet.</Hint>}
    </Dialog>
  );
}
