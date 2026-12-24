/* Rules (organism)
   For: the rules that add tasks by themselves: switching them on and off, writing and deleting them.
   Remember: saving a rule runs it at once, so it can add tasks straight away. */
import { useState } from "react";
import { Button } from "../atoms/Button";
import { Chip } from "../atoms/Chip";
import { Label } from "../atoms/Label";
import { Dialog } from "../molecules/Dialog";
import { RuleRow } from "../molecules/RuleRow";
import { act } from "../state/api";
import { closeDialog } from "../state/dialogs";
import { type Rule, RULE_STARTS, ruleSentence } from "../state/rules";
import { useStore } from "../state/store";
import { toast } from "../state/toast";
import { RuleForm } from "./RuleForm";
import styles from "./Rules.module.css";

export function Rules() {
  const { S } = useStore();
  const [edit, setEdit] = useState<Rule | null>(null);  // the one being written
  if (edit) {
    const save = async () => {
      if (!edit.name.trim()) { toast("Give the rule a name"); return; }
      const saved = await act(edit.id ? "PATCH" : "POST", edit.id ? `api/rules/${edit.id}` : "api/rules", edit).catch(() => null);
      if (!saved) return;
      toast(saved.made ? `Saved. It added ${saved.made} task${saved.made === 1 ? "" : "s"} now.` : "Saved");
      setEdit(null);
    };
    return (
      <Dialog title={edit.id ? "Edit a rule" : "New rule"} phone="full" onClose={closeDialog} foot={<>
        <Button kind="text" icon="arrow_back" onClick={() => setEdit(null)}>Back</Button>
        <Button kind="filled" icon="check" onClick={save}>{edit.id ? "Save rule" : "Add rule"}</Button>
      </>}>
        <RuleForm rule={edit} onChange={setEdit} />
      </Dialog>
    );
  }
  const rules = S.rules as Rule[];
  const remove = (r: Rule) => { if (confirm(`Delete the rule ${r.name}?`)) act("DELETE", `api/rules/${r.id}`, undefined, `Deleted ${r.name}`); };
  return (
    <Dialog title="Rules" phone="full" onClose={closeDialog}>
      <p>Rules add tasks for you when something happens. Each one adds a task once per occasion.</p>
      {rules.length > 0 && (
        <ul className={styles.list}>
          {rules.map((r) => (
            <RuleRow key={r.id} name={r.name} text={ruleSentence(r)} on={Boolean(r.on)} onEdit={() => setEdit(r)} onDelete={() => remove(r)}
              onSwitch={(on) => act("PATCH", `api/rules/${r.id}`, { on }, `${r.name} is ${on ? "on" : "off"}`)} />
          ))}
        </ul>
      )}
      <div className={styles.add}>
        <Label>Add a rule</Label>
        <div className={styles.chips}>{RULE_STARTS.map((s) => <Chip key={s.text} icon="add" onClick={() => setEdit(s.rule)}>{s.text}</Chip>)}</div>
      </div>
    </Dialog>
  );
}
