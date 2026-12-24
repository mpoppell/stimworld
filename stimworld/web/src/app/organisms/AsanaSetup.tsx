/* AsanaSetup (organism)
   For: connecting Asana step by step: a token, then which tasks come in and where they go.
   Remember: nothing is saved but the token until the last step. Settings changes it afterwards (AsanaChoices). */
import { useEffect, useRef, useState } from "react";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Hint } from "../atoms/Hint";
import { Note } from "../atoms/Note";
import { Segments } from "../atoms/Segments";
import { SelectField } from "../atoms/SelectField";
import { TextField } from "../atoms/TextField";
import { ButtonRow } from "../molecules/ButtonRow";
import { FormGrid } from "../molecules/FormGrid";
import { Guide } from "../molecules/Guide";
import { HowTo } from "../molecules/HowTo";
import { SliceCount } from "../molecules/SliceCount";
import { act, api } from "../state/api";
import { type AsanaChoices, type AsanaPreview, askPreview } from "../state/asana";
import { MARKER_NAMES } from "../state/asana-rules";
import { closeDialog, type DialogProps } from "../state/dialogs";
import { streamOptions } from "../state/settings";
import { setState, useStore } from "../state/store";
import { toast } from "../state/toast";
import { FieldRules } from "./FieldRules";

const STEPS = ["Make a token", "Paste it", "Your fields", "What comes in", "Bring them in"];

/** The choices so far, and what they'd bring in. It starts from what's saved, or else what your own tasks suggest. */
function useChoices() {
  const [choices, setChoices] = useState<Partial<AsanaChoices>>({}), [preview, setPreview] = useState<AsanaPreview | null>(null);
  const [suggested, setSuggested] = useState(false), latest = useRef(0);
  const start = async () => {
    const { config: now, suggest } = await askPreview({});
    const fresh = !now.rules.length && Boolean(suggest?.rules?.length);
    const first = { rules: fresh ? suggest!.rules! : now.rules, all_open: now.all_open, modified_days: now.modified_days, due_days: now.due_days, default_stream: now.default_stream };
    setSuggested(fresh);
    setChoices(first);
    setPreview(await askPreview(first));
  };
  const choose = (changes: Partial<AsanaChoices>) => {
    const next = { ...choices, ...changes }, mine = ++latest.current;
    setChoices(next);
    setTimeout(async () => {  // count again once they've stopped changing things
      if (mine !== latest.current) return;
      try { const found = await askPreview(next); if (mine === latest.current) setPreview(found); } catch (err) { toast((err as Error).message, { error: true }); }
    }, 200);
  };
  return { choices, preview, suggested, start, choose };
}

export function AsanaSetup({ at: first = 0 }: DialogProps["asana-setup"]) {
  const { S, ui } = useStore();
  const st = S.asana_status ?? {};
  const [at, setAt] = useState(first), [token, setToken] = useState(""), [replacing, setReplacing] = useState(false);
  const [error, setError] = useState<string | null>(null), [name, setName] = useState<string | null>(null);
  const { choices, preview: p, suggested, start, choose } = useChoices();
  const connected = st.configured && !replacing;
  const failed = (err: Error) => { toast(err.message, { error: true }); closeDialog(); };
  useEffect(() => { if (first >= 2) start().catch(failed); }, []);

  const connect = async () => {
    setError(null);
    try {
      if (!connected) {
        const data = await api("POST", "api/asana/token", { token });
        setState(data);
        setReplacing(false);
        setName(data.asana_me?.name);
      }
      await start();
      setAt(2);
    } catch (err) { setError((err as Error).message); }
  };
  const bringIn = async () => {
    await act("PATCH", "api/settings", { asana: { ...choices, enabled: true } }, `Asana is on: ${p!.bringing} tasks coming in`);
    ui.asana.preview = null;  // Settings counts again
    closeDialog();
  };
  const next = at === 0 ? { text: "I've copied it", run: () => setAt(1) }
    : at === 1 ? { text: "Connect", run: connect, disabled: !token && !connected }
      : at === 4 ? { text: "Bring them in", run: bringIn } : { text: "Next", run: () => setAt(at + 1), disabled: !p };
  const marked = (choices.rules ?? []).filter((r) => r.on).flatMap((r) => Object.entries(r.markers)).map(([value, marker]) => `${value} → ${MARKER_NAMES.find(([m]) => m === marker)?.[1]}`);

  return (
    <Guide title="Connect Asana" steps={STEPS} at={at} next={next} onBack={at > 0 ? () => setAt(at - 1) : undefined} onClose={closeDialog}>
      {at === 0 && (
        <>
          <p>A personal access token lets Stimworld read the tasks assigned to you and tick them off. It's kept in your Home Assistant, never anywhere else, and you can revoke it in Asana at any time.</p>
          <ButtonRow><Button kind="tonal" icon="open_in_new" href="https://app.asana.com/0/my-apps" target="_blank">Open Asana's developer console</Button></ButtonRow>
          <HowTo steps={[
            <>Click <b>Create new token</b>.</>,
            <>Call it <b>Stimworld</b>, tick the agreement and click <b>Create token</b>.</>,
            <>Click <b>Copy</b>. Asana only shows it once.</>,
          ]} />
        </>
      )}
      {at === 1 && connected && (
        <>
          <Note kind="ok">Already connected{st.user ? ` as ${st.user}` : ""}: {st.cached || 0} open tasks assigned to you.</Note>
          {st.token_source === "config" ? <Help>The token is set in Home Assistant's app Configuration.</Help> : <ButtonRow><Button kind="text" onClick={() => setReplacing(true)}>Use a different token</Button></ButtonRow>}
        </>
      )}
      {at === 1 && !connected && <TextField label="Personal access token" type="password" autoComplete="off" autoFocus value={token} onText={(text) => setToken(text.trim())} />}
      {at === 1 && error && <Note kind="error">{error}</Note>}
      {at >= 2 && !p && <Hint>Reading your tasks…</Hint>}
      {at === 2 && p && (
        <>
          {name && <Note kind="ok">Hi {name}. Stimworld has read {p.open} open tasks assigned to you.</Note>}
          <p>Which fields do you use to decide what to work on? Tick as many as you like. The first sorts your tasks and the next settles ties, so put the one that matters most at the top.</p>
          {suggested && <Help small>Suggested from your own tasks: change anything.</Help>}
          <FieldRules rules={choices.rules ?? []} fields={p.fields} onChange={(rules) => choose({ rules })} />
          <SliceCount preview={p} short />
        </>
      )}
      {at === 3 && p && (
        <>
          <p>Choose a slice of your Asana, what you'd look at this week, or everything that's open.</p>
          <ButtonRow>
            <Segments label="How much" choices={[{ value: "slice", text: "A slice" }, { value: "all", text: "All my open tasks" }]} value={choices.all_open ? "all" : "slice"} onPick={(much) => choose({ all_open: much === "all" })} />
          </ButtonRow>
          <Help>{choices.all_open ? "Every open task assigned to you, apart from any a field says Never to, in your fields' order. Up to 150, which you can raise in Settings."
            : "Besides your fields, these bring tasks in too (unless a field says Never)."}</Help>
          {!choices.all_open && (
            <FormGrid>
              {([["modified_days", "Changed in the last (days)"], ["due_days", "Due in the next (days)"]] as const).map(([key, label]) => (
                <TextField key={key} label={label} size="dense" type="number" value={String(choices[key] ?? "")} onDone={(n) => choose({ [key]: n === "" ? null : Number(n) })} />
              ))}
            </FormGrid>
          )}
          <SliceCount preview={p} />
        </>
      )}
      {at === 4 && p && (
        <>
          <Note kind="ok"><b>{p.bringing}</b> tasks will come in{p.subtasks_inside > 0 && `, with ${p.subtasks_inside} subtasks inside them`}.</Note>
          <SelectField label="They go to" value={choices.default_stream ?? "projects"} options={streamOptions("work")} onPick={(default_stream) => choose({ default_stream })} />
          {marked.length > 0 && <Help>Shown as markers: {marked.join(", ")}.</Help>}
          <Help>Completing a task here completes it in Asana. Deleting one only hides it here. You can change any of this later in Settings → Asana.</Help>
        </>
      )}
    </Guide>
  );
}
