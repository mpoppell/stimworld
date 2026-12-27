/* TabBar (organism)
   For: the row of view tabs across the top of Calendar, Board, Table, List and the Blueprint: open one, make one with +, and Save, Discard, Rename, Duplicate, Delete or Copy link.
   Remember: a dot marks a tab with changes not saved. Built-in tabs can't be deleted: their menu has Reset view instead. `extra` is put at the end of the row, such as the Calendar's Day / Week. */
import { type DragEvent, type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { Button } from "../atoms/Button";
import { Dot } from "../atoms/Dot";
import { Icon } from "../atoms/Icon";
import { IconButton } from "../atoms/IconButton";
import { Popover } from "../molecules/Popover";
import { PopoverPart } from "../molecules/PopoverPart";
import { tabAddress } from "../state/address";
import { deleteTab, discardTab, duplicateTab, moveTab, newTab, renameTab, resetTab, saveTab, type TabView, TYPES } from "../state/tabs";
import { toast } from "../state/toast";
import styles from "./TabBar.module.css";

export type TabBarProps = {
  tabs: TabView[];
  /** The open tab's id. */
  current: string;
  /** Whether a tab has changes not saved. */
  changed: (id: string) => boolean;
  /** Whether this account may make and change views. */
  canChange: boolean;
  /** A count beside a tab of each type, such as the Inbox's new tasks. */
  counts?: Record<string, number>;
  extra?: ReactNode;
};
type Open = { what: "new" | "menu"; at: DOMRect } | null;

const go = (view?: TabView) => { if (view) location.hash = `#/v/${view.id}`; };
const ICONS: Record<string, string> = Object.fromEntries(TYPES.map((t) => [t.type, t.icon]));

export function TabBar({ tabs, current, changed, canChange, counts = {}, extra }: TabBarProps) {
  const [open, setOpen] = useState<Open>(null), [held, setHeld] = useState<string | null>(null);
  const row = useRef<HTMLDivElement>(null);
  const tab = tabs.find((t) => t.id === current), dirty = Boolean(tab && canChange && changed(current));
  useLayoutEffect(() => { row.current?.querySelector("[aria-current]")?.scrollIntoView?.({ block: "nearest", inline: "nearest" }); }, [current]);
  const close = () => setOpen(null);
  const then = (run: () => unknown) => () => { close(); void run(); };
  const drop = (e: DragEvent, before: string) => { e.preventDefault(); if (held && held !== before) void moveTab(held, before); setHeld(null); };
  const copy = async () => {
    const link = `${location.origin}${location.pathname}${tabAddress()}`;
    try { await navigator.clipboard.writeText(link); toast("Link copied"); } catch { prompt("Copy this link", link); }
  };
  const rename = () => {
    const name = prompt("Name", tab?.name)?.trim();
    if (name && tab) void renameTab(tab.id, name);
  };
  return (
    <div className={styles.bar}>
      <div ref={row} className={styles.tabs} role="tablist" aria-label="View tabs">
        {tabs.map((t) => (
          <a key={t.id} href={`#/v/${t.id}`} role="tab" aria-selected={t.id === current} aria-current={t.id === current ? "page" : undefined}
            className={styles.tab} draggable={canChange} onDragStart={() => setHeld(t.id)} onDragOver={(e) => held && e.preventDefault()} onDrop={(e) => drop(e, t.id)}>
            <Icon name={ICONS[t.type] ?? "view_list"} size={18} /><span>{t.name}</span>
            {counts[t.type] > 0 && <span className={styles.count} aria-label={`${counts[t.type]} new`}>{counts[t.type]}</span>}
            {canChange && changed(t.id) && <span className={styles.dot} title="Changed, not saved"><Dot colour="var(--md-sys-color-primary)" /></span>}
          </a>
        ))}
        {canChange && tab && <IconButton icon="arrow_drop_down" label={`${tab.name} options`} onClick={(e) => setOpen({ what: "menu", at: e.currentTarget.getBoundingClientRect() })} />}
        {canChange && <IconButton icon="add" label="New view" onClick={(e) => setOpen({ what: "new", at: e.currentTarget.getBoundingClientRect() })} />}
      </div>
      {dirty && <div className={styles.save}><Button kind="text" size="small" onClick={discardTab}>Discard</Button><Button kind="tonal" size="small" icon="check" onClick={() => void saveTab()}>Save</Button></div>}
      {extra && <div className={styles.extra}>{extra}</div>}
      {open?.what === "new" && (
        <Popover label="New view" at={open.at} onClose={close}>
          {(["tasks", "things"] as const).map((source) => (
            <PopoverPart key={source} title={source === "tasks" ? "Tasks" : "Things"}>
              {TYPES.filter((t) => t.source === source).map((t) => (
                <Button key={t.type} kind="text" icon={t.icon} onClick={then(async () => go(await newTab(t.type)))}>{t.label}</Button>
              ))}
            </PopoverPart>
          ))}
        </Popover>
      )}
      {open?.what === "menu" && tab && (
        <Popover label={`${tab.name} options`} at={open.at} onClose={close}>
          <PopoverPart>
            <Button kind="text" icon="edit" onClick={then(rename)}>Rename</Button>
            <Button kind="text" icon="content_copy" onClick={then(async () => go(await duplicateTab(tab.id)))}>Duplicate</Button>
            <Button kind="text" icon="link" onClick={then(copy)}>Copy link</Button>
            {tab.built_in
              ? <Button kind="text" icon="restart_alt" onClick={then(() => resetTab(tab.id))}>Reset view</Button>
              : <Button kind="danger" icon="delete" onClick={then(() => confirm(`Delete ${tab.name}?`) && deleteTab(tab.id))}>Delete</Button>}
          </PopoverPart>
        </Popover>
      )}
    </div>
  );
}
