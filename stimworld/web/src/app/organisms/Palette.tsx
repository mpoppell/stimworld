/* Palette (organism)
   For: one box for everything (Ctrl+K): find a task, go somewhere, do something, or add what you typed.
   Remember: the arrow keys move and Enter chooses. What it can do is in state/commands. */
import { type KeyboardEvent, useLayoutEffect, useRef, useState } from "react";
import { openTask } from "../../old/doors.js";
import { Icon } from "../atoms/Icon";
import { act } from "../state/api";
import { findCommands } from "../state/commands";
import { closeDialog } from "../state/dialogs";
import { streamById } from "../state/filters";
import { quickContext } from "../state/quick";
import { useStore } from "../state/store";
import styles from "./Palette.module.css";

const TASKS = 7, AT_FIRST = 8;

export function Palette() {
  const { S } = useStore();
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState(0);
  const box = useRef<HTMLDialogElement>(null), list = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const dialog = box.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  const typed = search.trim(), small = typed.toLowerCase();
  const where = (title: string) => title.toLowerCase().indexOf(small);  // the earlier in the title, the better
  const tasks = typed ? S.items.filter((i) => i.status === "open" && where(i.title) >= 0).sort((a, b) => where(a.title) - where(b.title)).slice(0, TASKS) : [];
  const entries = [
    ...tasks.map((i) => ({ key: `task-${i.id}`, text: i.title, icon: "radio_button_unchecked", note: i.streams.map((id) => streamById(id)?.name).filter(Boolean).join(", "), run: () => openTask(i.id) })),
    ...findCommands(typed).map((c) => ({ ...c, key: c.text, note: "" })),
    ...(typed ? [{ key: "add", text: `Add “${typed}” as a task`, icon: "add", note: "", run: () => { act("POST", "api/quick-add", { text: typed, context: quickContext() }, `Added ${typed}`); } }] : []),
  ].slice(0, typed ? undefined : AT_FIRST);
  const at = Math.min(chosen, entries.length - 1);
  useLayoutEffect(() => { list.current?.children[at]?.scrollIntoView({ block: "nearest" }); }, [at]);

  const run = (entry: (typeof entries)[number]) => { closeDialog(); entry.run(); };
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step) setChosen(Math.max(0, Math.min(at + step, entries.length - 1)));
    else if (e.key === "Enter") run(entries[at]);
    else if (e.key === "Escape") closeDialog();  // a search box on its own would only clear itself
    else return;
    e.preventDefault();
  };
  return (
    <dialog ref={box} className={styles.palette} aria-label="Find a task or do something" onCancel={(e) => { e.preventDefault(); closeDialog(); }}
      onClick={(e) => { if (e.target === box.current) closeDialog(); }}>
      <div className={styles.search}>
        <Icon name="search" />
        <input type="search" autoComplete="off" placeholder="Find a task, or type what to do" aria-label="Find a task or do something" aria-controls="palette-list"
          aria-activedescendant={`palette-${at}`} value={search} onChange={(e) => { setSearch(e.target.value); setChosen(0); }} onKeyDown={keys} />
      </div>
      <ul id="palette-list" role="listbox" ref={list}>
        {entries.map((entry, n) => (
          <li key={entry.key} role="option" id={`palette-${n}`} aria-selected={n === at} onMouseMove={() => setChosen(n)} onClick={() => run(entry)}>
            <Icon name={entry.icon} size={20} /><span className={styles.text}>{entry.text}{entry.note && <small>{entry.note}</small>}</span>
          </li>
        ))}
      </ul>
      <div className={styles.keys}>↑ ↓ to move, Enter to choose, Esc to close</div>
    </dialog>
  );
}
