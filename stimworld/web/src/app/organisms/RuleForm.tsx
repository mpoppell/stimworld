/* RuleForm (organism)
   For: writing one rule: when it runs, for what, and the task it adds, with the whole rule in words underneath.
   Remember: it saves nothing. onChange gets the whole new rule. */
import { Help } from "../atoms/Help";
import { SelectField } from "../atoms/SelectField";
import { Switch } from "../atoms/Switch";
import { TextField } from "../atoms/TextField";
import { FormGrid } from "../molecules/FormGrid";
import { type Rule, RULE_UNITS, RULE_WHEN, ruleSentence } from "../state/rules";
import { useStore } from "../state/store";
import { THING_STATUS, thingOptions } from "../state/things";

const IMPORTANCE = [["normal", "Normal"], ["high", "High"], ["critical", "Critical"], ["low", "Low"]] as const;

export function RuleForm({ rule: r, onChange }: { rule: Rule; onChange: (rule: Rule) => void }) {
  const { S } = useStore();
  const match = r.match ?? {}, set = (change: Partial<Rule>) => onChange({ ...r, ...change });
  const setMatch = (change: Rule["match"]) => set({ match: { ...match, ...change } }), setTask = (change: Partial<Rule["task"]>) => set({ task: { ...r.task, ...change } });
  const pickWhen = (when: string) => set({
    when: when as Rule["when"], task: { ...r.task, copy: when === "task_done" && r.task.copy },
    ...(when === "status" && { match: { ...match, status: match.status ?? "sell" } }),
  });
  return (
    <>
      <TextField label="Name" maxLength={80} value={r.name} onText={(name) => set({ name })} />
      <SelectField label="When" value={r.when} options={RULE_WHEN} onPick={pickWhen} />
      {r.when === "warranty" && <TextField label="Days before it ends" type="number" min={0} max={365} value={String(r.days_before ?? 30)} onText={(n) => set({ days_before: Number(n) })} />}
      {r.when === "task_done" && <TextField label="Only tasks with these words (optional)" value={match.title ?? ""} onText={(title) => setMatch({ title })} />}
      {r.when === "status" && <SelectField label="Becomes" value={match.status ?? "sell"} options={Object.entries(THING_STATUS)} onPick={(status) => setMatch({ status })} />}
      <SelectField label="Only at or inside (optional)" value={String(match.where ?? "")} options={[["", "Anywhere"], ...thingOptions()]} onPick={(id) => setMatch({ where: id ? Number(id) : null })} />
      {r.when === "task_done" && <Switch label="Add the same task again (a repeat)" on={Boolean(r.task.copy)} onChange={(copy) => setTask({ copy })} />}
      {!r.task.copy && <>
        <TextField label="Task to add" maxLength={200} value={r.task.title ?? ""} onText={(title) => setTask({ title })} />
        <Help small>{"You can use {thing}, {place}, {date}, {person} and {title}; they're filled in for you."}</Help>
      </>}
      <FormGrid>
        <TextField label={r.when === "warranty" ? "Due after it ends" : "Due after"} type="number" min={0} max={1000} value={String(r.task.in ?? 0)} onText={(n) => setTask({ in: Number(n) })} />
        <SelectField label="Unit" value={r.task.unit ?? "days"} options={RULE_UNITS} onPick={(unit) => setTask({ unit })} />
        <SelectField label="Stream" value={String(r.task.stream ?? "")} options={[["", "Home default"], ...S.streams.filter((s) => !s.archived).map((s) => [String(s.id), s.name] as const)]}
          onPick={(id) => setTask({ stream: id ? Number(id) : null })} />
        <SelectField label="Importance" value={r.task.importance ?? "normal"} options={IMPORTANCE} onPick={(importance) => setTask({ importance })} />
      </FormGrid>
      <Help>{ruleSentence(r)}</Help>
    </>
  );
}
