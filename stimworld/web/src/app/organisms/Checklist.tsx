/* Checklist (organism)
   For: the steps inside a task, in the open task: tick a step, change its words, remove it, or add one.
   Remember: steps aren't tasks: no dates or streams. They're kept with the task in Stimworld only (state/checklist). */
import { useState } from "react";
import { IconButton } from "../atoms/IconButton";
import { Label } from "../atoms/Label";
import { addStep, checklistText, removeStep, rewordStep, tickStep } from "../state/checklist";
import type { Item } from "../state/types";
import styles from "./Checklist.module.css";

export function Checklist({ item }: { item: Item }) {
  const [adding, setAdding] = useState("");
  const steps = item.checklist ?? [];
  const add = () => { void addStep(item, adding); setAdding(""); };
  return (
    <div className={styles.checklist}>
      <Label>Checklist{steps.length > 0 && <span className={styles.count}> {checklistText(item)}</span>}</Label>
      {steps.length > 0 && (
        <ul className={styles.steps}>
          {steps.map((step) => (
            <li key={step.id} className={step.done ? styles.done : undefined}>
              <input type="checkbox" checked={step.done} aria-label={`${step.done ? "Untick" : "Tick"} ${step.text}`} onChange={() => tickStep(item, step.id)} />
              <input className={styles.text} defaultValue={step.text} aria-label="Step"
                onBlur={(e) => { const text = e.target.value.trim(); if (text && text !== step.text) void rewordStep(item, step.id, text); }}
                onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} />
              <IconButton icon="close" label={`Remove ${step.text}`} size={32} iconSize={18} onClick={() => removeStep(item, step.id)} />
            </li>
          ))}
        </ul>
      )}
      <input className={styles.add} placeholder="Add a step" aria-label="Add a step" value={adding} maxLength={300}
        onChange={(e) => setAdding(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") add(); }} onBlur={() => adding.trim() && add()} />
    </div>
  );
}
