/* AsanaCard (organism)
   For: Asana in Settings: connecting it, then choosing what comes in.
   Remember: the choices themselves are in AsanaChoices, and only show once it's on. Turning it on is step by step in AsanaSetup. A read that stopped at the page limit says so. */
import { useEffect } from "react";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Hint } from "../atoms/Hint";
import { Note } from "../atoms/Note";
import { SelectField } from "../atoms/SelectField";
import { ButtonRow } from "../molecules/ButtonRow";
import { act } from "../state/api";
import { type AsanaPreview, disconnectAsana, draftAsana, refreshPreview } from "../state/asana";
import { ago } from "../state/dates";
import { openDialog } from "../state/dialogs";
import { useStore } from "../state/store";
import { AsanaChoices } from "./AsanaChoices";
import { SettingsCard } from "./SettingsCard";

export function AsanaCard() {
  const { S, ui } = useStore();
  const st = S.asana_status ?? {}, preview: AsanaPreview | null = ui.asana.preview, on = Boolean(st.enabled);
  const summary = on ? `On, ${S.settings.asana?.all_open ? "all open tasks" : "a slice"}` : st.configured ? "Connected, nothing coming in yet" : "Not set up";
  return <SettingsCard name="asana" title="Asana" summary={summary}>{!st.configured ? <NotYet /> : !on && st.ok !== false ? <NothingYet /> : <Connected preview={preview} />}</SettingsCard>;
}

const NotYet = () => (
  <>
    <Help>Bring in the slice of your Asana that matters this week: by Status, priority score, recent changes and due dates. Nothing comes in until you've seen what would.</Help>
    <ButtonRow><Button kind="filled" icon="task_alt" onClick={() => openDialog("asana-setup", {})}>Set up Asana</Button></ButtonRow>
  </>
);

/** A token set in Home Assistant's Configuration can only be taken out there. */
function Disconnect({ children }: { children: string }) {
  const { S } = useStore();
  if (S.asana_status.token_source === "config") return null;
  return <Button kind="danger" icon="link_off" onClick={() => disconnectAsana()}>{children}</Button>;
}

function NothingYet() {
  const { S } = useStore();
  const { user } = S.asana_status;
  return (
    <>
      <Help>Connected{user ? ` as ${user}` : ""}. Nothing is coming in yet.</Help>
      <ButtonRow><Button kind="filled" onClick={() => openDialog("asana-setup", { at: 2 })}>Choose what comes in</Button><Disconnect>Disconnect</Disconnect></ButtonRow>
    </>
  );
}

function Connected({ preview }: { preview: AsanaPreview | null }) {
  const { S, ui } = useStore();
  const st = S.asana_status, spaces: { gid: string; name: string }[] = st.workspaces ?? [];
  useEffect(() => { if (!ui.asana.preview && !ui.asana.loading && st.ok) refreshPreview(0); }, [st.ok, ui.asana]);
  return (
    <>
      {st.ok === false ? <Note kind="error">{st.error}</Note>
        : <Help>Connected as {st.user || "you"}. {st.cached || 0} open tasks assigned to you, read {st.last_sync ? ago(st.last_sync) : "not yet"}.</Help>}
      {st.ok !== false && st.cut_short ? <Note kind="error">Asana has more tasks assigned to you than Stimworld reads: Stimworld stopped reading after {Number(st.cut_short).toLocaleString("en")}, so some may be missing here.</Note> : null}
      <ButtonRow>
        <Button kind="tonal" icon="sync" onClick={() => act("POST", "api/asana/refresh").then(() => refreshPreview(0))}>Read Asana again</Button>
        {spaces.length > 1 && <SelectField label="Workspace" size="dense" value={ui.asana.draft.workspace ?? preview?.config.workspace ?? st.workspace ?? ""} options={spaces.map((w) => [w.gid, w.name] as const)}
          onPick={(workspace) => draftAsana({ workspace })} />}
      </ButtonRow>
      {preview ? <AsanaChoices preview={preview} /> : <Hint>Reading your tasks…</Hint>}
      <ButtonRow><Disconnect>Disconnect Asana</Disconnect></ButtonRow>
    </>
  );
}
