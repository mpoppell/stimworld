/* FieldRules (organism)
   For: the ordered list of Asana fields that decide what you work on: tick, sort, reorder, remove, add.
   Remember: it saves nothing. onChange gets the whole new list. What the rules mean is in state/asana-rules. */
import { type PointerEvent, useRef, useState } from "react";
import { Button } from "../atoms/Button";
import { Checkbox } from "../atoms/Checkbox";
import { Help } from "../atoms/Help";
import { Hint } from "../atoms/Hint";
import { Icon } from "../atoms/Icon";
import { IconButton } from "../atoms/IconButton";
import { SelectField } from "../atoms/SelectField";
import { TextField } from "../atoms/TextField";
import { type AsanaField, type FieldRule, isNumber, moved, newRule, placeOf, ruleSummary, sortsFor, TYPE_NAMES } from "../state/asana-rules";
import styles from "./FieldRules.module.css";
import { RuleValues } from "./RuleValues";

export type FieldRulesProps = { rules: FieldRule[]; fields: AsanaField[]; onChange: (rules: FieldRule[]) => void };

export function FieldRules({ rules, fields, onChange }: FieldRulesProps) {
  const list = useRef<HTMLOListElement>(null);
  const [lift, setLift] = useState<{ from: number; to: number } | null>(null);  // one being dragged, and where it would land
  const shown = lift ? moved(rules, lift.from, lift.to) : rules;
  const set = (r: FieldRule, changes: Partial<FieldRule>) => onChange(rules.map((x) => (x === r ? { ...x, ...changes } : x)));

  const drag = (e: PointerEvent, from: number) => {
    e.preventDefault();
    let to = from;
    const move = (ev: globalThis.PointerEvent) => {
      const over = [...list.current!.children].findIndex((row) => { const box = row.getBoundingClientRect(); return ev.clientY > box.top && ev.clientY < box.bottom; });
      if (over < 0 || over === to) return;
      to = over;
      setLift({ from, to });
    };
    const up = () => {
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      setLift(null);
      if (to !== from) onChange(moved(rules, from, to));
    };
    setLift({ from, to });
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
  };

  const more = fields.filter((f) => f.can_decide && f.used && !rules.some((r) => r.field === f.name));
  return (
    <div className={styles.rules}>
      {!rules.length && <Hint>No fields yet. Add the ones you use to decide what to work on.</Hint>}
      {rules.length > 0 && (
        <ol ref={list} aria-label="Fields, in order">
          {shown.map((r, n) => (
            <Rule key={r.field} rule={r} field={fields.find((f) => f.name === r.field)} place={placeOf(shown, r)} lifted={lift?.to === n} onDrag={(e) => drag(e, n)}
              onChange={(changes) => set(r, changes)} onMove={(by) => onChange(moved(rules, n, n + by))} onRemove={() => onChange(rules.filter((x) => x !== r))} />
          ))}
        </ol>
      )}
      {more.length > 0 && (
        <span className={styles.add}>
          <SelectField label="Add a field" size="dense" value="" options={[["", "Add a field…"], ...more.map((f) => [f.name, `${f.name} (${TYPE_NAMES[f.type]}, on ${f.used})`] as const)]}
            onPick={(name) => { const f = more.find((x) => x.name === name); if (f) onChange([...rules, newRule(f)]); }} />
        </span>
      )}
    </div>
  );
}

type RuleProps = {
  rule: FieldRule; field?: AsanaField; place: string; lifted: boolean;
  onDrag: (e: PointerEvent) => void; onChange: (changes: Partial<FieldRule>) => void; onMove: (by: -1 | 1) => void; onRemove: () => void;
};

function Rule({ rule: r, field: f, place, lifted, onDrag, onChange, onMove, onRemove }: RuleProps) {
  const [open, setOpen] = useState(false);
  const about = f ? `${TYPE_NAMES[f.type] ?? f.type}, on ${f.used} open ${f.used === 1 ? "task" : "tasks"}` : "Not on any open task now";
  const low = r.sort === "low", limit = low ? "at_most" : "at_least";
  return (
    <li className={`${styles.rule} ${r.on ? "" : styles.off} ${lifted ? styles.lifted : ""}`}>
      <div className={styles.head}>
        <span className={styles.handle} title="Drag to reorder" aria-hidden="true" onPointerDown={onDrag}><Icon name="drag_indicator" /></span>
        <span className={styles.name}>
          <Checkbox label={`Use ${r.field}`} checked={r.on} onChange={(on) => onChange({ on })} />
          <span><b>{r.field}</b><small>{about}</small></span>
        </span>
        <span className={styles.sort}>
          {r.on ? <SelectField label="Sort" size="dense" value={r.sort} options={sortsFor(r, f)} onPick={(sort) => onChange({ sort: sort as FieldRule["sort"] })} /> : <Help>Not used</Help>}
        </span>
        <span className={styles.buttons}>
          {place && <span className={styles.place} title={place === "1st" ? "Sorts first" : "Settles ties"}>{place}</span>}
          <IconButton icon="arrow_upward" label={`Move ${r.field} up`} size={36} onClick={() => onMove(-1)} />
          <IconButton icon="arrow_downward" label={`Move ${r.field} down`} size={36} onClick={() => onMove(1)} />
          <IconButton icon="close" label={`Remove ${r.field}`} size={36} onClick={onRemove} />
        </span>
      </div>
      {r.on && f && isNumber(r, f) && (
        <div className={styles.body}>
          <span className={styles.limit}>
            <TextField label={`Always bring in at ${low ? "most" : "least"}`} size="dense" type="number" placeholder="off" value={String(r[limit] ?? "")}
              onDone={(n) => onChange({ at_least: null, at_most: null, [limit]: n === "" ? null : Number(n) })} />
          </span>
          {f.max !== null && <Help small>Your open tasks run from {f.min} to {f.max}.</Help>}
        </div>
      )}
      {r.on && f && !isNumber(r, f) && f.values.length > 0 && (
        <div className={styles.body}>
          <div className={styles.summary}>
            <Help>{ruleSummary(r)}</Help>
            <Button kind="text" size="small" icon={open ? "check" : "edit_note"} onClick={() => setOpen(!open)}>{open ? "Done" : "Choose values"}</Button>
          </div>
          {open && <RuleValues rule={r} values={f.values} onChange={onChange} />}
        </div>
      )}
    </li>
  );
}
