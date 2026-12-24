/* Ends (organism)
   For: a list of what a meeting is connected to. Each opens, and each can be disconnected.
   Remember: `entries` is what the server sends for a meeting. It doesn't refresh itself, so ask again in onChange. */
import { Hint } from "../atoms/Hint";
import { ConnectionRow } from "../molecules/ConnectionRow";
import { type Connection, disconnect, END_ICON } from "../state/connect";
import { openEnd } from "../state/dialogs";

export type EndsProps = { entries: Connection[]; onChange: () => void };

export function Ends({ entries, onChange }: EndsProps) {
  if (!entries.length) return <Hint>Nothing connected yet.</Hint>;
  return (
    <ul>
      {entries.map((e) => (
        <ConnectionRow key={e.id} icon={END_ICON[e.other.kind]} title={e.other.title} note={[e.label, e.other.sub].filter(Boolean).join(" · ")}
          onOpen={() => openEnd(e.other)} onRemove={() => { disconnect(e.id).then(onChange, () => {}); }} />
      ))}
    </ul>
  );
}
