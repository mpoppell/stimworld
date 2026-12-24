/* Inspector (tool)
   For: whatever's picked in Edit: what to look for, its buttons, your verdict, and your note for Claude.
   Remember: it can be one model, a group of alike ones, or a whole type, and each keeps a note of its own. */
import { useLayoutEffect, useRef } from "react";
import { changed, useValley } from "../../world/changes";
import type { Asset } from "../../world/types";
import { EDIT } from "../../world/view";
import { BackLink } from "../../atoms/BackLink";
import { Kicker } from "../../atoms/Kicker";
import { PanelButton } from "../../atoms/PanelButton";
import { VerdictDot } from "../../atoms/VerdictDot";
import { Actions } from "../../molecules/Actions";
import { RUIN_TYPES } from "../../organisms/ruins/kinds";
import { AddBlock } from "./AddBlock";
import styles from "./EditorPart.module.css";
import own from "./Inspector.module.css";
import { byId, MODEL_TYPES } from "./models";
import { NotePictures } from "./NotePictures";
import { NOTES, saveNotes, VERDICT } from "./notes";
import { attachPictures, pastedPictures } from "./pictures";
import { PlaceBlock } from "./PlaceBlock";
import { chooseModel, frameChosen, setViewMode, showChosen } from "./show";
import { backToList } from "./tools";

/** Your verdict, your note and its pictures, for the thing with this id. */
function Review({ id }: { id: string }) {
  const note = NOTES[id] || {};
  const keep = (more: object) => { NOTES[id] = { ...NOTES[id], ...more, at: Date.now() }; saveNotes(); changed(); };
  return (
    <>
      <div className={styles.label}>Does it look right?</div>
      {note.v === "actioned" && <p className={own.actioned}><VerdictDot verdict="actioned" />Actioned, for review: check it, then pick a verdict</p>}
      <Actions kind="close" label="Verdict" oneLine>
        {Object.entries(VERDICT).map(([v, name]) => <PanelButton key={v} size="compact" kind={note.v === v ? "main" : "outline"} aria-pressed={note.v === v} onClick={() => keep({ v: note.v === v ? undefined : v })}>{name}</PanelButton>)}
      </Actions>
      <label className={styles.label}>Notes for Claude
        <textarea id="edNotes" className={own.note} rows={3} placeholder="What to change, keep or try. You can paste a picture here too." value={note.n || ""} onChange={(e) => keep({ n: e.target.value })}
          onPaste={(e) => { const files = pastedPictures(e.clipboardData); if (files.length) { e.preventDefault(); attachPictures(id, files); } }} />
      </label>
      <NotePictures id={id} pids={note.imgs || []} />
    </>
  );
}
/** What there is to know about one model, and the buttons only it has. */
function Preview({ asset: a }: { asset: Asset }) {
  const p = a.preview;
  return (
    <>
      {a.variants && <Actions kind="close" label="Variant">{a.variants.map((v) => <PanelButton key={v.label} size="compact" kind={v.on() ? "main" : "outline"} aria-pressed={v.on()} onClick={() => { v.set(); showChosen(); changed(); }}>{v.label}</PanelButton>)}</Actions>}
      {p && (
        <>
          <div className={styles.label}>{p.label}</div>
          <label className={own.preview}>
            <input type="range" id="edPrev" min={p.min} max={p.max} step={p.step} value={p.get()} aria-label={p.label} onChange={(e) => { p.set(+e.target.value); if (!EDIT.restore.includes(p.reset)) EDIT.restore.push(p.reset); changed(); }} />
            <output>{p.get()}</output>
          </label>
          <p className={`${styles.words} ${own.hint}`}>{p.hint}</p>
        </>
      )}
      <PlaceBlock asset={a} />
    </>
  );
}

export function Inspector() {
  useValley();
  const box = useRef<HTMLDivElement>(null), sel = EDIT.sel, chosen = JSON.stringify(sel);
  useLayoutEffect(() => { if (box.current) box.current.scrollTop = 0; }, [chosen]);
  if (EDIT.adding) return <div ref={box} id="edInsp" className={own.inspector} aria-live="polite"><AddBlock /></div>;
  if (!sel || !EDIT.cur.length) return null;

  const one: Asset | null = sel.type ? null : EDIT.cur[0], all: Asset[] = EDIT.cur;
  const id = sel.group ? `group:${sel.type}|${sel.group}` : sel.type ? `type:${sel.type}` : one!.id;
  const [, typeName, typeNote] = MODEL_TYPES.find(([t]) => t === (one ? one.type : sel.type))!;
  const note = sel.group ? RUIN_TYPES.find((x) => x.name === sel.group)?.note || typeNote : one?.note || typeNote;
  const kind = sel.group ? `${typeName}: all ${all.filter((a) => !a.yard).length}, together` : one ? `${typeName}${one.sub ? `, ${one.sub.toLowerCase()}` : ""}` : `All ${all.length}, together`;
  const counts: Record<string, number> = {}; if (sel.group) all.forEach((a) => { if (!a.yard && a.sub) counts[a.sub] = (counts[a.sub] || 0) + 1; });
  return (
    <div ref={box} id="edInsp" className={own.inspector} aria-live="polite">
      <BackLink id="edBack" className={styles.back} onClick={backToList}>All models</BackLink>
      <Kicker>{kind}</Kicker>
      <h3 className={styles.title}>{sel.group || one?.name || typeName}</h3>
      {one ? <details key={id} className={own.look}><summary>What to look for</summary><p className={styles.words}>{note}</p></details> : <p className={styles.words}>{note}</p>}
      {Object.keys(counts).length > 1 && <p className={styles.words}><b>Variants:</b> {Object.entries(counts).sort((p, q) => q[1] - p[1]).map(([v, n]) => `${v.toLowerCase()} (${n})`).join("; ")}</p>}
      <Actions kind="close">
        <PanelButton size="compact" onClick={frameChosen}>Frame it</PanelButton>
        <PanelButton size="compact" onClick={() => setViewMode(EDIT.mode === "alone" ? "valley" : "alone")}>{EDIT.mode === "alone" ? "Show it in the valley" : "See it on its own"}</PanelButton>
        {one?.twin && byId[one.twin] && <PanelButton size="compact" onClick={() => chooseModel({ item: one.twin }, false)}>{one.twinLabel}</PanelButton>}
      </Actions>
      {one && <Preview asset={one} />}
      <Review key={`${id} note`} id={id} />
    </div>
  );
}
