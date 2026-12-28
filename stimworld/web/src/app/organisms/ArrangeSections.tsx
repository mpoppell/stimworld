/* ArrangeSections (organism)
   For: arranging the open task: drag or move each section up or down, choose when it shows, then save it for you or (Everything accounts) for everyone.
   Remember: it edits a draft (state/task-layout); nothing changes for anyone until a Save. "Use everyone's" drops your own layout. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Icon } from "../atoms/Icon";
import { IconButton } from "../atoms/IconButton";
import { Segments } from "../atoms/Segments";
import { useStore } from "../state/store";
import { arrangeDraft, cancelArranging, moveSection, resetLayout, saveLayout, SECTION_NAMES, setShow, SHOWS, type Show } from "../state/task-layout";
import styles from "./ArrangeSections.module.css";

export type ArrangeSectionsProps = { /** An Everything account can save everyone's layout. */ forEveryone: boolean; /** You have a layout of your own. */ ownLayout: boolean };

export function ArrangeSections({ forEveryone, ownLayout }: ArrangeSectionsProps) {
  useStore();
  const [dragging, setDragging] = useState<number | null>(null);
  const draft = arrangeDraft();
  return (
    <section className={styles.arrange} aria-label="Arrange the task view">
      <Help>Drag sections into the order you want, and choose when each shows. Tucked-away ones wait under More sections.</Help>
      <ol className={styles.list}>
        {draft.map((s, n) => (
          <li key={s.key} className={`${styles.row} ${dragging === n ? styles.lifted : ""}`} draggable
            onDragStart={(e) => { setDragging(n); e.dataTransfer.effectAllowed = "move"; }}
            onDragOver={(e) => { e.preventDefault(); if (dragging !== null && dragging !== n) { moveSection(dragging, n - dragging); setDragging(n); } }}
            onDragEnd={() => setDragging(null)}>
            <span className={styles.handle} aria-hidden="true"><Icon name="drag_indicator" size={20} /></span>
            <span className={styles.name}>{SECTION_NAMES[s.key]}</span>
            <Segments label={`When ${SECTION_NAMES[s.key]} shows`} size="small" value={s.show} onPick={(v) => setShow(s.key, v as Show)}
              choices={SHOWS.map(([value, text]) => ({ value, text }))} />
            <span className={styles.moves}>
              <IconButton icon="arrow_upward" label={`Move ${SECTION_NAMES[s.key]} up`} disabled={n === 0} onClick={() => moveSection(n, -1)} />
              <IconButton icon="arrow_downward" label={`Move ${SECTION_NAMES[s.key]} down`} disabled={n === draft.length - 1} onClick={() => moveSection(n, 1)} />
            </span>
          </li>
        ))}
      </ol>
      <div className={styles.foot}>
        <Button kind="filled" icon="check" onClick={() => saveLayout(false)}>Save for me</Button>
        {forEveryone && <Button kind="tonal" onClick={() => saveLayout(true)}>Save for everyone</Button>}
        {ownLayout && <Button kind="text" icon="restart_alt" onClick={() => resetLayout()}>Use everyone's</Button>}
        <Button kind="text" onClick={cancelArranging}>Cancel</Button>
      </div>
      {forEveryone && <Help small>Everyone's layout is where each account starts. Anyone who saves their own keeps theirs.</Help>}
    </section>
  );
}
