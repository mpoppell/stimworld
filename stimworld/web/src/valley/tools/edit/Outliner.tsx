/* Outliner (tool)
   For: the list of every model and area in the valley, by type, in Edit.
   Remember: searching opens everything that matches. */
import { useEffect, useRef } from "react";
import { changed, useValley } from "../../world/changes";
import type { Asset } from "../../world/types";
import { EDIT } from "../../world/view";
import { ASSETS, MODEL_TYPES, typeName } from "./models";
import { NOTES } from "./notes";
import { OutlineLine } from "./OutlineLine";
import styles from "./Outliner.module.css";
import { chooseModel } from "./show";

const verdict = (id: string) => NOTES[id]?.v;
const toggle = (key: string) => { if (!EDIT.open.delete(key)) EDIT.open.add(key); changed(); };

export function Outliner({ search }: { search: string }) {
  useValley();
  const tree = useRef<HTMLElement>(null), q = search.trim().toLowerCase(), sel = EDIT.sel || {};
  useEffect(() => { // bring what was picked in the valley into view
    if (!EDIT.scrollTo) return;
    const now = tree.current!.querySelector("[aria-current=true]"); if (now) { now.scrollIntoView({ block: "nearest" }); EDIT.scrollTo = false; }
  });
  const isOpen = (key: string) => !!q || EDIT.open.has(key);
  const item = (a: Asset) => <li key={a.id}><OutlineLine kind="item" id={a.id} name={a.name} about={a.sub} verdict={verdict(a.id)} chosen={sel.item === a.id} onPick={() => chooseModel({ item: a.id })} /></li>;
  const group = (type: string, name: string, all: Asset[]) => {
    const key = `${type}|${name}`, items = all.filter((a) => a.group === name).sort((a, b) => (b.yard ? 1 : 0) - (a.yard ? 1 : 0)), n = items.filter((a) => !a.yard).length;
    return (
      <li key={key}>
        <OutlineLine kind="group" id={key} name={name} about={`${n} in the valley${items.length > n ? ", and a showcase" : ""}`} verdict={verdict(`group:${key}`)} chosen={sel.type === type && sel.group === name}
          open={isOpen(key)} onOpen={() => toggle(key)} onPick={() => chooseModel({ type, group: name })} />
        {isOpen(key) && <ul>{items.map(item)}</ul>}
      </li>
    );
  };
  return (
    <nav ref={tree} id="edTree" className={styles.tree} aria-label="Models and areas by type">
      {MODEL_TYPES.map(([type, name]) => {
        const all: Asset[] = ASSETS.filter((a) => a.type === type), items = all.filter((a) => !q || `${a.name} ${a.sub || ""} ${typeName[a.type]}`.toLowerCase().includes(q));
        if (!items.length) return null;
        const fix = all.filter((a) => verdict(a.id) === "fix").length, groups = [...new Set(items.flatMap((a) => a.group || []))];
        return (
          <div key={type}>
            <OutlineLine kind="type" id={type} name={name} about={`${all.length} ${all.length === 1 ? "item" : "items"}${fix ? `, ${fix} need${fix === 1 ? "s" : ""} work` : ""}`} verdict={verdict(`type:${type}`)} chosen={sel.type === type && !sel.group}
              open={isOpen(type)} onOpen={() => toggle(type)} onPick={() => { EDIT.open.add(type); chooseModel({ type }); }} />
            {isOpen(type) && <ul>{groups.map((g) => group(type, g, items))}{items.filter((a) => !a.group).map(item)}</ul>}
          </div>
        );
      })}
    </nav>
  );
}
