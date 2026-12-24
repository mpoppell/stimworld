/* AsanaChoices (organism)
   For: choosing which Asana tasks come in, how they look here, and which stream they go to, with a count of what that would bring.
   Remember: nothing here takes effect until Save. A change is a draft in state/asana. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { SectionTitle } from "../atoms/SectionTitle";
import { SelectField } from "../atoms/SelectField";
import { Switch } from "../atoms/Switch";
import { TextField } from "../atoms/TextField";
import { ButtonRow } from "../molecules/ButtonRow";
import { ChipGroup } from "../molecules/ChipGroup";
import { FormGrid } from "../molecules/FormGrid";
import { SliceCount } from "../molecules/SliceCount";
import { type AsanaChoices as Choices, type AsanaPreview, draftAsana, saveAsana } from "../state/asana";
import { streamOptions, toggled } from "../state/settings";
import { useStore } from "../state/store";
import { FieldRules } from "./FieldRules";

type NumberChoice = "modified_days" | "due_days" | "cap" | "high_at" | "critical_at";

export function AsanaChoices({ preview: p }: { preview: AsanaPreview }) {
  const { ui } = useStore();
  const cfg: Choices = { ...p.config, ...ui.asana.draft }, changed = Object.keys(ui.asana.draft).length > 0;
  const number = (key: NumberChoice, label: string, hint: string) => (
    <TextField label={label} size="dense" type="number" placeholder={hint} value={String(cfg[key] ?? "")} onDone={(n) => draftAsana({ [key]: n === "" ? null : Number(n) })} />
  );
  const named = (list: { name: string }[]) => list.map((f) => ({ value: f.name, text: f.name }));
  const scores = cfg.rules.find((r) => r.on && p.fields.find((f) => f.name === r.field)?.type === "number")?.field;
  const others = p.fields.filter((f) => f.used && !cfg.rules.some((r) => r.field === f.name)).slice(0, 16);
  const texts = p.fields.filter((f) => f.used && f.type === "text");
  const notes = cfg.notes_fields ?? texts.map((f) => f.name).filter((name) => /note|next.?step/i.test(name));  // until they've chosen
  const projects = p.projects.filter((x) => x.gid).slice(0, 12);
  const send = (gid: string, stream: string) => {
    const { [gid]: _, ...rest } = cfg.project_streams ?? {};
    draftAsana({ project_streams: stream ? { ...rest, [gid]: stream } : rest });
  };
  return (
    <>
      <SectionTitle inCard>Fields that decide what you work on</SectionTitle>
      <Help>Tick the fields you use. The first one sorts your tasks, the next settles ties, and so on; then the most recently changed. Add or remove fields any time.</Help>
      <FieldRules rules={cfg.rules} fields={p.fields} onChange={(rules) => draftAsana({ rules })} />

      <SectionTitle inCard>Also bring in</SectionTitle>
      <Switch label="All my open tasks (unless a field says Never)" on={cfg.all_open} onChange={(all_open) => draftAsana({ all_open })} />
      <Help>{cfg.all_open ? "Every open task assigned to you comes in, apart from any a field leaves out. Your fields still set the order. Up to the most you allow."
        : "An open task comes in when any field above brings it in, or any of these is true, unless a field leaves it out. Up to the most you allow."}</Help>
      <FormGrid>
        {number("modified_days", "Changed in the last (days)", "0 = off")}
        {number("due_days", "Due in the next (days)", "0 = off")}
        <TextField label="Tagged in Asana with" size="dense" placeholder="stimworld" value={cfg.tag ?? ""} onDone={(tag) => draftAsana({ tag })} />
        {number("cap", "The most to bring in", "150")}
      </FormGrid>
      <SliceCount preview={p} />

      <SectionTitle inCard>How they look here</SectionTitle>
      <FormGrid>
        {scores && number("high_at", `High importance from ${scores}`, "off")}
        {scores && number("critical_at", `Critical from ${scores}`, "off")}
        <SelectField label="Projects go to" size="dense" value={cfg.default_stream} options={streamOptions()} onPick={(default_stream) => draftAsana({ default_stream })} />
      </FormGrid>
      {others.length > 0 && <ChipGroup title="Also show these fields on tasks" choices={named(others)} chosen={cfg.show_fields ?? []} onPick={(name) => draftAsana({ show_fields: toggled(cfg.show_fields ?? [], name) })} />}
      {texts.length > 0 && <ChipGroup title="Notes to read on tasks" choices={named(texts.slice(0, 12))} chosen={notes} onPick={(name) => draftAsana({ notes_fields: toggled(notes, name) })} />}
      <Switch label="Each task's description too" on={cfg.description} onChange={(description) => draftAsana({ description })} />
      <Help small>Shown in the open task under its notes. You can edit them there, and they go to Asana when you sync.</Help>
      {projects.length > 0 && (
        <FormGrid title="Send some projects to their own stream">
          {projects.map((x) => (
            <SelectField key={x.gid} label={`${x.name} (${x.count} coming in)`} size="dense" value={cfg.project_streams?.[x.gid] ?? ""} options={[["", "Same as the rest"], ...streamOptions()]} onPick={(stream) => send(x.gid, stream)} />
          ))}
        </FormGrid>
      )}
      <ButtonRow>
        {cfg.enabled ? (
          <>
            <Button kind="filled" icon="check" disabled={!changed} onClick={() => saveAsana()}>Save</Button>
            <Button kind="danger" onClick={() => saveAsana({ enabled: false })}>Turn Asana off</Button>
          </>
        ) : (
          <>
            <Button kind="filled" icon="check" disabled={!p.bringing} onClick={() => saveAsana({ enabled: true })}>Bring in these {p.bringing}</Button>
            <Button kind="outlined" disabled={!changed} onClick={() => saveAsana()}>Save without turning on</Button>
          </>
        )}
        {changed && <Help small>Not saved yet: the counts above show what these settings would do.</Help>}
      </ButtonRow>
    </>
  );
}
