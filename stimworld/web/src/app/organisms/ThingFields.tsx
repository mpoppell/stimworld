/* ThingFields (organism)
   For: the details of a place or thing, each saved as you leave it, with ways to pin and hide them on this device.
   Remember: which ones a kind of thing has is in state/thing-fields. Pinned ones are drawn by PinnedFields, near the top. */
import { Chip } from "../atoms/Chip";
import { Help } from "../atoms/Help";
import { Icon } from "../atoms/Icon";
import { IconButton } from "../atoms/IconButton";
import { SelectField } from "../atoms/SelectField";
import { TextField } from "../atoms/TextField";
import { Fold } from "../molecules/Fold";
import { act } from "../state/api";
import { changed, useStore } from "../state/store";
import { allFields, type FieldDef, fieldPrefs, fieldsFor, hideField, isFilled, movePinned, NOTES, pinField } from "../state/thing-fields";
import { thingOptions } from "../state/things";
import type { Thing } from "../state/types";
import styles from "./ThingFields.module.css";

/** One detail to fill in. An empty one is null. */
export function ThingField({ field: f, value, onChange }: { field: FieldDef; value: unknown; onChange: (value: string | null) => void }) {
  const text = String(value ?? "");
  if (f.type === "select") return <SelectField label={f.name} value={text} options={f.choices ?? []} onPick={(v) => onChange(v || null)} />;
  if (f.type === "longtext") return <TextField label={f.name} rows={f.rows} value={text} onDone={(v) => onChange(v || null)} />;
  return <TextField label={f.name} type={f.type ?? "text"} step={f.type === "number" ? "any" : undefined} value={text} onDone={(v) => onChange(v || null)} />;
}

const save = (thing: Thing, key: string) => (value: string | null) => { act("PATCH", `api/things/${thing.id}`, { details: { [key]: value } }); };
const button = (icon: string, label: string, onClick: () => void) => <span className={styles.button}><IconButton icon={icon} label={label} size={28} iconSize={16} onClick={onClick} /></span>;

export function PinnedFields({ thing }: { thing: Thing }) {
  useStore();
  const all = allFields(), pinned = fieldPrefs().pinned.map((key) => all.find((f) => f.key === key)).filter((f) => f !== undefined);
  if (!pinned.length) return null;
  return (
    <div className={styles.pinned}>
      <h3><Icon name="keep" size={16} />Pinned</h3>
      {pinned.map((f, n) => (
        <div key={f.key} className={styles.field}>
          <ThingField field={f} value={thing.details?.[f.key]} onChange={save(thing, f.key)} />
          <div className={styles.buttons}>
            {n > 0 && button("arrow_upward", `Move ${f.name} up`, () => movePinned(f.key, -1))}
            {n < pinned.length - 1 && button("arrow_downward", `Move ${f.name} down`, () => movePinned(f.key, 1))}
            {button("keep_off", `Unpin ${f.name}`, () => pinField(f.key))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function ThingFields({ thing }: { thing: Thing }) {
  const { ui } = useStore();
  const details = thing.details ?? {}, { pinned, hidden } = fieldPrefs();
  const shown = fieldsFor(thing.kind, details).filter((f) => !pinned.includes(f.key) && !hidden.includes(f.key));
  const short = shown.filter((f) => f.type !== "longtext"), long = shown.filter((f) => f.type === "longtext");
  const away = allFields().filter((f) => hidden.includes(f.key));
  const draw = (f: FieldDef) => (
    <div key={f.key} className={styles.field}>
      <ThingField field={f} value={details[f.key]} onChange={save(thing, f.key)} />
      <div className={`${styles.buttons} ${styles.shy}`}>
        {button("keep", `Pin ${f.name} to the top`, () => pinField(f.key))}
        {button("visibility_off", `Hide ${f.name} on this device`, () => hideField(f.key))}
      </div>
    </div>
  );
  return (
    <Fold title="Details" hint={`${short.filter((f) => isFilled(details, f)).length} filled in`} open={ui.thingMore !== false} onToggle={(open) => { ui.thingMore = open; changed(); }}>
      <div className={styles.two}>{short.map(draw)}</div>
      {long.map(draw)}
      <ThingField field={NOTES} value={details.notes} onChange={save(thing, "notes")} />
      <SelectField label="Inside" value={String(thing.parent_id ?? "")} options={[["", "Top level"], ...thingOptions(thing.id)]}
        onPick={(id) => act("PATCH", `api/things/${thing.id}`, { parent_id: id ? Number(id) : null })} />
      {away.length > 0 && (
        <div className={styles.hidden}>
          <Help small>Hidden on this device:</Help>
          <div className={styles.chips}>{away.map((f) => <Chip key={f.key} icon="visibility" title={`Show ${f.name} again`} onClick={() => hideField(f.key)}>{f.name}</Chip>)}</div>
        </div>
      )}
    </Fold>
  );
}
