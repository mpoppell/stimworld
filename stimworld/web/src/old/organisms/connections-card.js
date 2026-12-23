import { S, ui } from "../state/store.js";
import { button, el, icon } from "../atoms/dom.js";
import { act } from "../state/api.js";
import { startTimer } from "./app-bar.js";
import { render } from "../pages/render.js";
import { haOptions, saveSettings } from "../pages/settings.js";
import { stepsList, wizard } from "./wizard.js";
import { gmailWizard } from "./gmail-setup.js";
import { asanaWizard } from "./asana-setup.js";


/* ----- the Connections overview and the Get set up checklist ----- */

function connectionRows() {
  const st = S.settings;
  const g = (S.email_status || {}).gmail || {};
  const a = S.asana_status || {};
  const lists = Object.entries(S.todo_status || {});
  const phones = (haOptions && haOptions.notify) || [];
  const phoneName = (n) => n.replace("notify.mobile_app_", "").replace("notify.", "").replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
  const rows = [];
  rows.push({
    icon: "phone", name: "Phone notifications",
    state: st.notify_targets.length ? "ok" : "off",
    text: st.notify_targets.length ? `Sending to ${st.notify_targets.map(phoneName).join(", ")}` : phones.length ? `Found ${phones.map(phoneName).join(", ")}` : "No phone found yet",
    action: st.notify_targets.length ? button("text", "Send a test", () => act("POST", "api/notify-test", undefined, "Sent a test notification"))
      : phones.length ? button("tonal", `Use ${phoneName(phones[0])}`, () => saveSettings({ notify_targets: [phones[0]] }, "Notifications go to your phone now")) : null,
  });
  rows.push({
    icon: "checklist", name: "Home Assistant to-do lists",
    state: !lists.length ? "off" : lists.every(([, v]) => v.ok) ? "ok" : "bad",
    text: lists.length ? lists.map(([k, v]) => `${k}${v.ok ? "" : ": " + v.error}`).join(", ") : "No stream linked to a list",
    action: button("text", "Manage", () => scrollToCard("streams")),
  });
  rows.push({
    icon: "mail", name: "Gmail",
    state: !g.configured ? "off" : g.ok === false ? "bad" : "ok",
    text: !g.configured ? "Star an email and it becomes a task" : g.ok === false ? g.error : `Connected as ${g.account || "you"}, ${g.starred || 0} starred`,
    action: !g.configured ? button("filled", "Set up", () => gmailWizard()) : g.ok === false ? button("tonal", "Fix", () => gmailWizard(3)) : button("text", "Settings", () => scrollToCard("email")),
  });
  rows.push({
    icon: "task_alt", name: "Asana",
    state: !a.configured ? "off" : a.ok === false ? "bad" : a.enabled ? "ok" : "half",
    text: !a.configured ? "Your most important Asana tasks, here" : a.ok === false ? a.error
      : a.enabled ? `${S.items.filter((i) => i.source === "asana" && i.status === "open").length} tasks in, of ${a.cached || 0} open` : `Connected, nothing brought in yet`,
    action: !a.configured ? button("filled", "Set up", () => asanaWizard())
      : a.enabled ? button("text", "Fine-tune", () => scrollToCard("asana")) : button("tonal", "Choose what comes in", () => asanaWizard(2)),
  });
  rows.push({
    icon: "mail", name: "Outlook", state: "off", text: "Needs your work IT: see the options",
    action: button("text", "Options", () => wizard("Outlook", [{ title: "Your options", body: () => el("div", {},
      el("p", {}, "Work Microsoft 365 usually blocks the simple routes, so this depends on what your IT allows."),
      stepsList(
        [el("b", {}, "Microsoft 365 connector for Claude. "), "If IT lets you connect it, Claude can check your flagged email on a schedule and send it to Stimworld. It can't unflag emails."],
        [el("b", {}, "Ask IT for a Microsoft Graph app. "), "Gives the same two-way behaviour as Gmail."],
        [el("b", {}, "Power Automate premium. "), "A flow can send flagged email to Home Assistant's stimworld.import_email action."]),
      el("p", { class: "muted" }, "Ask Claude to set up whichever is possible."))}])),
  });
  return rows;
}

function connectionsCard() {
  const rows = connectionRows();
  const chipFor = { ok: ["Connected", "ok"], bad: ["Needs attention", "bad"], half: ["Not on yet", "half"], off: ["Not set up", "off"] };
  return el("section", { class: "card", id: "card-connections" }, el("h2", {}, "Connections"),
    el("ul", { class: "connections" }, rows.map((r) => el("li", {},
      el("span", { class: `conn-icon ${r.state}` }, icon(r.icon)),
      el("div", { class: "conn-body" }, el("div", { class: "conn-name" }, r.name, el("span", { class: `status-chip ${chipFor[r.state][1]}` }, chipFor[r.state][0])),
        el("div", { class: "conn-text" }, r.text)),
      r.action || el("span")))));
}

function scrollToCard(name) {
  ui.openCards.add(name);
  if (ui.view !== "settings") location.hash = "#/settings"; else render();
  setTimeout(() => {
    const card = document.getElementById(`card-${name}`);
    if (card) { card.scrollIntoView({ behavior: "smooth", block: "start" }); card.classList.add("flash"); setTimeout(() => card.classList.remove("flash"), 1600); }
  }, 80);
}

function setupCard() {
  const s = S.setup || {};
  if (s.dismissed) return null;
  const items = [
    ["phone", "Get notifications on your phone", s.phone, () => scrollToCard("connections")],
    ["lists", "Keep your Home Assistant to-do lists in step", s.lists, () => scrollToCard("streams")],
    ["gmail", "Turn starred Gmail into tasks", s.gmail, () => gmailWizard()],
    ["asana", "Bring in your most important Asana tasks", s.asana, () => (S.asana_status || {}).configured ? asanaWizard(2) : asanaWizard()],
    ["pomodoro", "Try a pomodoro", s.pomodoro, () => startTimer("pomodoro")],
  ];
  const done = items.filter((i) => i[2]).length;
  if (done === items.length) return null;
  return el("section", { class: "setup-card" },
    el("div", { class: "setup-head" }, el("h3", {}, "Get Stimworld set up"), el("span", { class: "muted" }, `${done} of ${items.length} done`),
      el("span", { class: "spacer" }), button("text", "Hide", () => act("POST", "api/setup/dismiss", {}, "Hidden. Settings → Connections has it all."))),
    el("ul", {}, items.map(([key, text, ok, go]) => el("li", { class: ok ? "done" : "" },
      icon(ok ? "check_circle_fill" : "radio_button_unchecked"), el("span", {}, text),
      ok ? null : button("text", key === "pomodoro" ? "Start one" : "Set up", go)))));
}

export { connectionsCard, setupCard };
