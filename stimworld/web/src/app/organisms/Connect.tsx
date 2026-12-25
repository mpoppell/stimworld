/* Connect (organism)
   For: connecting a task, thing or meeting to another: choose how, then find it or make it.
   Remember: the ways to connect, and what each means, are in state/connect. */
import { useEffect, useState } from "react";
import { Chip } from "../atoms/Chip";
import { Help } from "../atoms/Help";
import { TextField } from "../atoms/TextField";
import { Dialog } from "../molecules/Dialog";
import { type Pick, PickList } from "../molecules/PickList";
import { CHOICES, connect, END_ICON, findEnds, type Found } from "../state/connect";
import { closeAfter, closeDialog, type DialogProps } from "../state/dialogs";
import { useIsPhone } from "../state/screen";
import styles from "./Connect.module.css";

const NOTHING: Found = { results: [], create: [] };

export function Connect({ from, choice: first, then }: DialogProps["connect"]) {
  const choices = CHOICES[from.kind], phone = useIsPhone();
  const [choice, setChoice] = useState(choices.find((c) => c.id === first) ?? choices[0]);
  const [search, setSearch] = useState("");
  const [found, setFound] = useState(NOTHING);
  useEffect(() => {
    let current = true;  // an answer to an older search is left alone
    const ask = setTimeout(() => { findEnds(from, search).then((answer) => { if (current && answer) setFound(answer); }, () => {}); }, search ? 150 : 0);
    return () => { current = false; clearTimeout(ask); };
  }, [from.kind, from.id, search]);
  const pick = async (other: Parameters<typeof connect>[2], title: string) => {
    const answer = await closeAfter(connect(from, choice, other, title));
    if (answer) then?.(answer);
  };
  const picks: Pick[] = [
    ...found.results.map((r) => ({ key: `${r.kind}:${r.id}`, icon: END_ICON[r.kind], text: r.title, note: r.sub, onPick: () => pick({ kind: r.kind, id: r.id }, r.title) })),
    ...found.create.map((c) => ({ key: `new ${c.new}`, icon: "add", fresh: true, text: `New ${c.new} “${c.title}”${c.new === "thing" ? " (wish list)" : ""}`, onPick: () => pick(c, c.title) })),
  ];
  // on a phone the search box comes first, at the top of the screen
  const box = <TextField label="Search tasks, things and meetings" type="search" data-focus value={search} onText={setSearch}
    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); picks[0]?.onPick(); } }} />;
  return (
    <Dialog title={`Connect ${from.title}`} onClose={closeDialog} phone="full">
      {phone && box}
      <div className={styles.choices} role="group" aria-label="How they're connected">
        {choices.map((c) => <Chip key={c.id} pressed={c === choice} onClick={() => setChoice(c)}>{c.text}</Chip>)}
      </div>
      <Help>{choice.help}</Help>
      {!phone && box}
      <PickList label="Tasks, things and meetings" roomy={phone} picks={picks} empty={search.trim() ? "Nothing matches." : "Type to search."} />
    </Dialog>
  );
}
