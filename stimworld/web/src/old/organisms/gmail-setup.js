import { api } from "../../app/state/api";
import { label } from "../../app/state/names";
import { S, setState } from "../../app/state/store";
import { $, button, el, outlined, select, switchRow } from "../atoms/dom.js";
import { saveSettings } from "../pages/settings.js";
import { linkButton, note, stepsFrom, stepsList, wizard } from "./wizard.js";


/* ----- Gmail: your own Google script ----- */

function gmailWizard(startAt = 0) {
  const ctx = { copied: false, url: S.settings.gmail_bridge_url || "" };
  const fixStep = (msg) => /different key/i.test(msg) ? 0 : /Anyone|sign-in|deploy|permission/i.test(msg) ? 2 : 3;
  const steps = [
    { title: "Copy the script", nextLabel: "I've copied it", body: (c) => {
      const box = el("textarea", { class: "script-box", readonly: true, rows: "7", hidden: !c.showScript, "aria-label": "Gmail script" });
      if (c.script) box.value = c.script;
      return el("div", {},
        el("p", {}, "Stimworld writes a small script for your Google account. It runs as you, inside Google, and only reads your starred emails' subject, sender and date, and stars, unstars or archives them. No password, and nothing in Home Assistant is opened to the internet."),
        el("div", { class: "inline" }, button("filled", c.copied ? "Copied" : "Copy script", async () => {
          const { script } = await api("GET", "api/email/bridge-script");
          c.script = script;
          try { await navigator.clipboard.writeText(script); c.copied = true; c.showScript = false; }
          catch { c.showScript = true; c.copied = true; }  // the panel can't reach the clipboard: copy by hand
          c.redraw();
          if (c.showScript) { const t = $("#wizard .script-box"); t.focus(); t.select(); }
        }, { icon: c.copied ? "check" : "content_copy" })),
        c.showScript ? note("Your browser blocked copying here. The script is selected below: press Ctrl+C (or ⌘C) to copy it.") : null,
        box,
        c.error && fixStep(c.error) === 0 ? note(c.error, "error") : null);
    } },
    { title: "Paste it into Google", nextLabel: "Done, it's saved", body: () => el("div", {},
      el("div", { class: "inline" }, linkButton("Open Google Apps Script", "https://script.google.com/create")),
      stepsList(
        "Check you're signed in to the Gmail account you want: its picture is at the top right.",
        "Click in the code, select everything (Ctrl+A or ⌘A) and paste the script over it.",
        ["Click ", el("b", {}, "Untitled project"), " at the top and call it ", el("b", {}, "Stimworld"), "."],
        ["Save: the disk icon, or Ctrl+S."])) },
    { title: "Publish it", nextLabel: "It's deployed", body: (c) => el("div", {},
      stepsList(
        ["In the script, click the blue ", el("b", {}, "Deploy"), " button, then ", el("b", {}, "New deployment"), "."],
        ["Next to ", el("b", {}, "Select type"), ", click the gear and choose ", el("b", {}, "Web app"), ". Set these two:"]),
      el("div", { class: "mock" },
        el("div", { class: "mock-row" }, el("span", {}, "Execute as"), el("b", { class: "hl" }, "Me")),
        el("div", { class: "mock-row" }, el("span", {}, "Who has access"), el("b", { class: "hl" }, "Anyone"))),
      stepsFrom(3,
        ["Click ", el("b", {}, "Deploy"), ", then ", el("b", {}, "Authorise access"), " and pick your account."],
        ["Google says it hasn't verified the app, because it's your own script. Click ", el("b", {}, "Advanced"), ", then ", el("b", {}, "Go to Stimworld (unsafe)"), ", then ", el("b", {}, "Allow"), "."],
        ["If Google didn't ask, pick ", el("b", {}, "authorize"), " in the menu next to ", el("b", {}, "Run"), " at the top, press ", el("b", {}, "Run"), " and allow access the same way."]),
      note("\"Anyone\" only lets Stimworld reach the script. It answers nothing without the key Stimworld wrote into it, and that key is unique to your Home Assistant."),
      c.error && fixStep(c.error) === 2 ? note(c.error, "error") : null) },
    { title: "Connect", hideNext: true, body: (c) => {
      const input = el("input", { type: "url", value: c.url, placeholder: " ", autofocus: true });
      const check = async () => {
        c.url = input.value.trim();
        if (!c.url) return;
        c.checking = true; c.error = null; c.redraw();
        try {
          await api("PATCH", "api/settings", { gmail_bridge_url: c.url });
          const data = await api("GET", "api/state");
          setState(data);
          const g = (data.email_status || {}).gmail || {};
          if (g.ok === false) throw new Error(g.error);
          c.done = g;
        } catch (err) { c.error = err.message; }
        c.checking = false; c.redraw();
      };
      input.addEventListener("paste", () => setTimeout(check, 50));
      if (c.done) {
        return el("div", {},
          note(`Connected as ${c.done.account || "you"}. ${c.done.starred || 0} starred ${c.done.starred === 1 ? "email" : "emails"} found.`, "ok"),
          el("div", { class: "grid2" }, outlined("Starred email goes to", select(S.streams.filter((x) => !x.archived).map((x) => [x.key, `${x.name} (${label(x.context)})`]),
            S.settings.email_stream.gmail, (v) => saveSettings({ email_stream: { gmail: v } })))),
          switchRow("Completing a task archives the email too", S.settings.email_done_archive, (v) => saveSettings({ email_done_archive: v })),
          el("p", { class: "muted" }, "From now on, star an email in Gmail and it shows up here within a few minutes."),
          el("div", { class: "inline end" }, button("filled", "Done", () => c.close(), { icon: "check" })));
      }
      const back = c.error ? fixStep(c.error) : null;
      return el("div", {},
        el("p", {}, "When it's deployed, Google shows a ", el("b", {}, "Web app"), " URL ending in /exec. Copy it and paste it here. Stimworld checks it straight away."),
        outlined("Web app URL", input),
        c.checking ? el("p", { class: "muted" }, "Checking with your script…") : null,
        c.error ? note(c.error, "error") : null,
        el("div", { class: "inline end" },
          c.error && back !== 3 ? button("text", `Go back to step ${back + 1}`, () => c.go(back)) : null,
          button("filled", "Connect", check, { disabled: c.checking })));
    } },
  ];
  wizard("Connect Gmail", steps, ctx, startAt);
}

export { gmailWizard };
