/* EmailCard (organism)
   For: connecting Gmail and Outlook, and where their starred or flagged emails go.
   Remember: connecting is step by step in GmailSetup. Only an email's subject, sender, date and link ever come across. */
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Note } from "../atoms/Note";
import { SectionTitle } from "../atoms/SectionTitle";
import { SelectField } from "../atoms/SelectField";
import { Switch } from "../atoms/Switch";
import { ButtonRow } from "../molecules/ButtonRow";
import { FormGrid } from "../molecules/FormGrid";
import { act } from "../state/api";
import { gmailStatus } from "../state/connections";
import { openDialog } from "../state/dialogs";
import { saveSettings, streamOptions } from "../state/settings";
import { useStore } from "../state/store";
import { SettingsCard } from "./SettingsCard";

export function EmailCard() {
  const { S } = useStore();
  const st = S.settings, g = gmailStatus(), outlook = S.email_status?.outlook, viaScript = g.method === "bridge";
  const checked = g.at ? `Checked ${new Date(g.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}, ${g.starred || 0} starred.` : "Not checked yet.";
  const setUp = (at?: number) => openDialog("gmail-setup", { at });
  return (
    <SettingsCard name="email" title="Email" summary={g.ok ? `Gmail connected${g.account ? `: ${g.account}` : ""}` : g.configured ? "Gmail needs attention" : "Not set up"}>
      <Help>Star an email in Gmail and it becomes a task. Only the subject, sender, date and a link come across; the email itself stays in Gmail.</Help>
      <SectionTitle inCard>Gmail</SectionTitle>
      {!g.configured ? <Help>Not connected. Star an email in Gmail and it becomes a task here.</Help>
        : g.ok === false ? <Note kind="error">{g.error}</Note>
          : <Help>Connected {viaScript ? "through your Google script" : "with an app password"}{g.account ? ` as ${g.account}` : ""}. {checked}</Help>}
      <ButtonRow>
        {!g.configured ? <Button kind="filled" icon="mail" onClick={() => setUp()}>Set up Gmail</Button>
          : g.ok === false ? <Button kind="filled" onClick={() => setUp(3)}>Fix it</Button>
            : <Button kind="outlined" onClick={() => setUp(viaScript ? 3 : 0)}>{viaScript ? "Change the script address" : "Switch to the Google script (no password)"}</Button>}
        {g.configured && <Button kind="tonal" icon="sync" onClick={() => act("POST", "api/email/sync")}>Check Gmail now</Button>}
        {viaScript && <Button kind="danger" icon="link_off" onClick={() => saveSettings({ gmail_bridge_url: "" }, "Gmail disconnected")}>Disconnect</Button>}
      </ButtonRow>
      <FormGrid><SelectField label="Starred Gmail goes to" value={st.email_stream.gmail} options={streamOptions()} onPick={(gmail) => saveSettings({ email_stream: { gmail } })} /></FormGrid>
      <Switch label="Completing a task archives the email too" on={st.email_done_archive} onChange={(email_done_archive) => saveSettings({ email_done_archive })} />
      <SectionTitle inCard>Outlook</SectionTitle>
      <Help>{outlook?.at ? `Flagged emails last arrived ${new Date(outlook.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}.`
        : "Not connected yet. Flagged Outlook emails can be sent in with the stimworld.import_email action."}</Help>
      <FormGrid><SelectField label="Flagged Outlook goes to" value={st.email_stream.outlook} options={streamOptions()} onPick={(to) => saveSettings({ email_stream: { outlook: to } })} /></FormGrid>
    </SettingsCard>
  );
}
