/* GmailSetup (organism)
   For: connecting Gmail step by step, through a small script in your own Google account.
   Remember: the script comes from the server with this Stimworld's own key in it, so never show it anywhere else.
   Google's words in <b> have to match its screens. */
import { useRef, useState } from "react";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Note } from "../atoms/Note";
import { SelectField } from "../atoms/SelectField";
import { Switch } from "../atoms/Switch";
import { TextField } from "../atoms/TextField";
import { ButtonRow } from "../molecules/ButtonRow";
import { Guide } from "../molecules/Guide";
import { HowTo } from "../molecules/HowTo";
import { api } from "../state/api";
import { closeDialog, type DialogProps } from "../state/dialogs";
import { saveSettings, streamOptions } from "../state/settings";
import { setState, useStore } from "../state/store";
import type { Dict } from "../state/types";
import styles from "./GmailSetup.module.css";

const STEPS = ["Copy the script", "Paste it into Google", "Publish it", "Connect"];
const NEXT = ["I've copied it", "Done, it's saved", "It's deployed"];
/** Which step puts right what the script's answer complained about. */
const stepFor = (error: string) => (/different key/i.test(error) ? 0 : /Anyone|sign-in|deploy|permission/i.test(error) ? 2 : 3);

export function GmailSetup({ at: first = 0 }: DialogProps["gmail-setup"]) {
  const [at, setAt] = useState(first), [error, setError] = useState<string | null>(null);
  const trouble = error !== null && stepFor(error) === at && <Note kind="error">{error}</Note>;
  return (
    <Guide title="Connect Gmail" steps={STEPS} at={at} onBack={at > 0 ? () => setAt(at - 1) : undefined} next={at < 3 ? { text: NEXT[at], run: () => setAt(at + 1) } : undefined} onClose={closeDialog}>
      {at === 0 && <Copy />}
      {at === 1 && (
        <>
          <ButtonRow><Button kind="tonal" icon="open_in_new" href="https://script.google.com/create" target="_blank">Open Google Apps Script</Button></ButtonRow>
          <HowTo steps={[
            "Check you're signed in to the Gmail account you want: its picture is at the top right.",
            "Click in the code, select everything (Ctrl+A or ⌘A) and paste the script over it.",
            <>Click <b>Untitled project</b> at the top and call it <b>Stimworld</b>.</>,
            "Save: the disk icon, or Ctrl+S.",
          ]} />
        </>
      )}
      {at === 2 && (
        <>
          <HowTo steps={[
            <>In the script, click the blue <b>Deploy</b> button, then <b>New deployment</b>.</>,
            <>Next to <b>Select type</b>, click the gear and choose <b>Web app</b>. Set these two:</>,
          ]} />
          <dl className={styles.settings}><div><dt>Execute as</dt><dd>Me</dd></div><div><dt>Who has access</dt><dd>Anyone</dd></div></dl>
          <HowTo from={3} steps={[
            <>Click <b>Deploy</b>, then <b>Authorise access</b> and pick your account.</>,
            <>Google says it hasn't verified the app, because it's your own script. Click <b>Advanced</b>, then <b>Go to Stimworld (unsafe)</b>, then <b>Allow</b>.</>,
            <>If Google didn't ask, pick <b>authorize</b> in the menu next to <b>Run</b> at the top, press <b>Run</b> and allow access the same way.</>,
          ]} />
          <Note>"Anyone" only lets Stimworld reach the script. It answers nothing without the key Stimworld wrote into it, and that key is unique to your Home Assistant.</Note>
        </>
      )}
      {at === 3 && <Address error={error} onError={setError} onGo={setAt} />}
      {at < 3 && trouble}
    </Guide>
  );
}

function Copy() {
  const [copied, setCopied] = useState(false), [byHand, setByHand] = useState<string | null>(null);
  const copy = async () => {
    const { script } = await api("GET", "api/email/bridge-script");
    try { await navigator.clipboard.writeText(script); setByHand(null); }
    catch { setByHand(script); }  // inside Home Assistant the page may not reach the clipboard
    setCopied(true);
  };
  return (
    <>
      <p>Stimworld writes a small script for your Google account. It runs as you, inside Google, and only reads your starred emails' subject, sender and date, and stars, unstars or archives them.
        No password, and nothing in Home Assistant is opened to the internet.</p>
      <ButtonRow><Button kind="filled" icon={copied ? "check" : "content_copy"} onClick={copy}>{copied ? "Copied" : "Copy script"}</Button></ButtonRow>
      {byHand !== null && (
        <>
          <Note>Your browser blocked copying here. The script is selected below: press Ctrl+C (or ⌘C) to copy it.</Note>
          <textarea ref={(box) => { box?.focus(); box?.select(); }} className={styles.script} readOnly rows={7} aria-label="Gmail script" value={byHand} />
        </>
      )}
    </>
  );
}

function Address({ error, onError, onGo }: { error: string | null; onError: (error: string | null) => void; onGo: (step: number) => void }) {
  const { S } = useStore();
  const [url, setUrl] = useState<string>(S.settings.gmail_bridge_url || ""), [checking, setChecking] = useState(false), [found, setFound] = useState<Dict<any> | null>(null);
  const box = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const check = async () => {
    const address = box.current!.value.trim();
    if (!address) return;
    setChecking(true);
    onError(null);
    try {
      await api("PATCH", "api/settings", { gmail_bridge_url: address });
      const data = await api("GET", "api/state");
      setState(data);
      const gmail = data.email_status?.gmail ?? {};
      if (gmail.ok === false) throw new Error(gmail.error);
      setFound(gmail);
    } catch (err) { onError((err as Error).message); }
    setChecking(false);
  };
  if (found) {
    return (
      <>
        <Note kind="ok">Connected as {found.account || "you"}. {found.starred || 0} starred {found.starred === 1 ? "email" : "emails"} found.</Note>
        <SelectField label="Starred email goes to" value={S.settings.email_stream.gmail} options={streamOptions()} onPick={(gmail) => saveSettings({ email_stream: { gmail } })} />
        <Switch label="Completing a task archives the email too" on={S.settings.email_done_archive} onChange={(email_done_archive) => saveSettings({ email_done_archive })} />
        <Help>From now on, star an email in Gmail and it shows up here within a few minutes.</Help>
        <ButtonRow end><Button kind="filled" icon="check" onClick={closeDialog}>Done</Button></ButtonRow>
      </>
    );
  }
  const back = error === null ? 3 : stepFor(error);
  return (
    <>
      <p>When it's deployed, Google shows a <b>Web app</b> URL ending in /exec. Copy it and paste it here. Stimworld checks it straight away.</p>
      <TextField ref={box} label="Web app URL" type="url" autoFocus value={url} onText={setUrl} onPaste={() => setTimeout(check, 50)} />
      {checking && <Help>Checking with your script…</Help>}
      {error !== null && <Note kind="error">{error}</Note>}
      <ButtonRow end>
        {back !== 3 && <Button kind="text" onClick={() => onGo(back)}>Go back to step {back + 1}</Button>}
        <Button kind="filled" disabled={checking} onClick={check}>Connect</Button>
      </ButtonRow>
    </>
  );
}
