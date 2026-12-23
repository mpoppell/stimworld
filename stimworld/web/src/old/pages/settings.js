import { S, ui } from "../state/store.js";
import { DAYS } from "../state/names.js";
import { $, button, chip, el, icon, iconButton, outlined, seg, select, switchRow } from "../atoms/dom.js";
import { act, api } from "../state/api.js";
import { label } from "../state/lookup.js";
import { setTheme } from "../state/theme.js";
import { render } from "./render.js";
import { asanaCard } from "../organisms/asana-card.js";
import { gmailWizard } from "../organisms/gmail-setup.js";
import { connectionsCard } from "../organisms/connections-card.js";


/* ================= settings ================= */

let haOptions = null;
function settingsBusy() {
  const a = document.activeElement;
  return a && a.closest && a.closest(".settings") && a.matches("input:not([type=checkbox]), select, textarea");
}
async function saveSettings(changes, message = "Saved") {
  await act("PATCH", "api/settings", changes, message);
}

function renderSettings(view) {
  const st = S.settings;
  const o = haOptions || { todo: [], notify: [], person: [], calendar: [], zones: [] };
  if (!haOptions) api("GET", "api/ha/options").then((x) => { haOptions = x; if (ui.view === "settings") render(); }).catch(() => { haOptions = { todo: [], notify: [], person: [], calendar: [], zones: [] }; });

  const looks = el("section", { class: "card" },
    el("h2", {}, "Appearance"),
    el("p", {}, "Match Home Assistant follows its light or dark theme (or your device's, outside Home Assistant). Saved for this browser."),
    seg([["auto", "Match Home Assistant"], ["light", "Light"], ["dark", "Dark"]], ui.theme, setTheme));

  const days = el("div", { class: "chips" }, DAYS.map((d, i) => chip(d, {
    pressed: st.working_days.includes(i),
    onclick: () => {
      const set = new Set(st.working_days);
      if (set.has(i)) set.delete(i); else set.add(i);
      saveSettings({ working_days: [...set] });
    },
  })));
  const ctx = el("section", { class: "card" },
    el("h2", {}, "Home and Work"),
    el("p", {}, `Auto shows Work at your work zone, the working-from-home choice when you're home during working hours, and Home the rest of the time. Right now: ${S.context.auto_reason.toLowerCase()}.`),
    el("div", { class: "group" }, el("span", { class: "label" }, "Working days"), days),
    el("div", { class: "grid2" },
      outlined("Work starts", el("input", { type: "time", value: st.work_start, onchange: (e) => saveSettings({ work_start: e.target.value }) })),
      outlined("Work ends", el("input", { type: "time", value: st.work_end, onchange: (e) => saveSettings({ work_end: e.target.value }) })),
      outlined("Working from home shows", select([["both", "Both"], ["work", "Work"], ["home", "Home"]], st.wfh_context, (v) => saveSettings({ wfh_context: v }))),
      outlined("Where you are comes from", select(o.person, st.presence_entity, (v) => saveSettings({ presence_entity: v }), "Nobody (time only)")),
      outlined("Your work zone", select(o.zones, st.work_zone_name, (v) => saveSettings({ work_zone_name: v }))),
      outlined("Public holidays calendar", select(o.calendar, st.holiday_calendar, (v) => saveSettings({ holiday_calendar: v }), "None"))));

  const calStatus = (S.agenda || {}).status || {};
  const cals = el("section", { class: "card", id: "card-calendars" },
    el("h2", {}, "Calendars"),
    el("p", {}, "Events from these calendars show on Today in time order, with Home or Work tasks. Only each event's title, time, place and meeting link are read: never its description."),
    o.calendar.length ? el("div", { class: "cal-list" }, o.calendar.map((c) => {
      const v = (st.calendars || {})[c.entity_id] || "off";
      const cs = calStatus[c.entity_id];
      return el("div", { class: "row-line" },
        el("span", {}, c.name, cs ? el("small", { class: cs.ok ? "muted" : "error-text" }, cs.ok ? ` · ${cs.count} today` : ` · ${cs.error}`) : null),
        seg([["home", "Home"], ["work", "Work"], ["off", "Off"]], v,
          (x) => saveSettings({ calendars: { ...(st.calendars || {}), [c.entity_id]: x } }, x === "off" ? `${c.name} is off Today` : `${c.name} shows with ${label(x)}`), "tiny"));
    })) : el("p", { class: "empty" }, haOptions ? "No calendars in Home Assistant yet." : "Looking for your calendars…"));

  const p = st.pomodoro;
  const num = (key, text, max) => outlined(text, el("input", { type: "number", min: "1", max: String(max), value: p[key],
    onchange: (e) => saveSettings({ pomodoro: { [key]: Number(e.target.value) } }) }));
  const pomo = el("section", { class: "card" },
    el("h2", {}, "Pomodoro"),
    el("div", { class: "grid2" }, num("focus", "Focus (minutes)", 240), num("short_break", "Short break (minutes)", 240),
      num("long_break", "Long break (minutes)", 240), num("rounds", "Rounds before a long break", 12)),
    el("div", {},
      switchRow("Start breaks by themselves", p.auto_start_breaks, (v) => saveSettings({ pomodoro: { auto_start_breaks: v } })),
      switchRow("Start the next focus round by itself", p.auto_start_focus, (v) => saveSettings({ pomodoro: { auto_start_focus: v } }))));

  const targets = o.notify.length ? el("div", { class: "chips" }, o.notify.map((n) => chip(n.replace("notify.mobile_app_", "").replace("notify.", ""), {
    pressed: st.notify_targets.includes(n), icon: "notifications",
    onclick: () => {
      const set = new Set(st.notify_targets);
      if (set.has(n)) set.delete(n); else set.add(n);
      saveSettings({ notify_targets: [...set] });
    },
  }))) : el("p", { class: "empty" }, haOptions ? "No phones found. Install the Home Assistant Companion app and sign in." : "Looking for your phones…");
  const notes = el("section", { class: "card", id: "card-notifications" },
    el("h2", {}, "Phone notifications"),
    el("p", {}, "Sent through the Home Assistant Companion app, with buttons to start the next round, skip, or tick a reminder off."),
    el("div", { class: "group" }, el("span", { class: "label" }, "Send to"), targets),
    el("div", {},
      switchRow("When a focus round or break ends", st.notify_pomodoro, (v) => saveSettings({ notify_pomodoro: v })),
      switchRow("Task reminders", st.notify_reminders, (v) => saveSettings({ notify_reminders: v }))),
    st.notify_targets.length ? el("div", {}, button("outlined", "Send a test", () => act("POST", "api/notify-test", undefined, "Sent a test notification"), { icon: "notifications" })) : null);

  const streams = el("section", { class: "card", id: "card-streams" }, el("h2", {}, "Streams"),
    el("p", {}, "Streams group your tasks. Each belongs to Home or Work, and a task can sit in several. Link a stream to a Home Assistant to-do list to keep the two in step."));
  for (const g of ["home", "work"]) {
    streams.append(el("h3", {}, label(g)));
    const mine = S.streams.filter((s) => s.context === g);
    const live = mine.filter((x) => !x.archived);
    for (const s of mine) {
      const pos = live.indexOf(s);
      streams.append(el("div", { class: `stream-edit${s.archived ? " archived" : ""}` },
        el("input", { type: "color", class: "swatch", value: s.color, "aria-label": `${s.name} colour`, onchange: (e) => act("PATCH", `api/streams/${s.id}`, { color: e.target.value }) }),
        outlined("Name", el("input", { value: s.name, onchange: (e) => act("PATCH", `api/streams/${s.id}`, { name: e.target.value }, "Renamed") }), "dense"),
        outlined("Side", select([["home", "Home"], ["work", "Work"]], s.context, (v) => act("PATCH", `api/streams/${s.id}`, { context: v })), "dense"),
        outlined("To-do list", select(o.todo, s.todo_entity, (v) => act("PATCH", `api/streams/${s.id}`, { todo_entity: v || null }, v ? "Linked. Syncing now." : "Unlinked"), "None"), "dense"),
        el("div", { class: "moves" },
          s.archived ? button("text", "Restore", () => act("PATCH", `api/streams/${s.id}`, { archived: false })) : [
            iconButton("arrow_upward", `Move ${s.name} up`, () => moveStream(live, pos, -1)),
            iconButton("arrow_downward", `Move ${s.name} down`, () => moveStream(live, pos, 1)),
            iconButton("archive", `Archive ${s.name}`, () => act("PATCH", `api/streams/${s.id}`, { archived: true }, `Archived ${s.name}`))])));
      const moves = streams.lastChild.querySelectorAll(".moves .icon-btn");
      if (moves.length) { moves[0].disabled = pos <= 0; moves[1].disabled = pos >= live.length - 1; }
    }
  }
  const newName = el("input", { placeholder: " " });
  let newCtx = "home";
  const ctxPick = select([["home", "Home"], ["work", "Work"]], "home", (v) => { newCtx = v; });
  streams.append(el("form", { class: "inline", onsubmit: (e) => {
    e.preventDefault();
    act("POST", "api/streams", { name: newName.value, context: newCtx }, `Added ${newName.value}`).then(() => { newName.value = ""; });
  } }, outlined("New stream", newName, "dense"), outlined("Side", ctxPick, "dense"), button("tonal", "Add stream", null, { submit: true, icon: "add" })));
  streams.append(el("div", { class: "grid2" },
    ...["home", "work"].map((c) => outlined(`New ${label(c)} tasks go to`,
      select(S.streams.filter((s) => s.context === c && !s.archived).map((s) => [s.key, s.name]), S.settings.default_stream[c],
        (v) => saveSettings({ default_stream: { [c]: v } }))))));

  const em = S.email_status || { gmail: {} };
  const g = em.gmail || {};
  const viaScript = g.method === "bridge";
  const status = !g.configured ? null
    : g.ok === false ? el("p", { class: "error-text" }, g.error)
      : el("p", {}, `Connected ${viaScript ? "through your Google script" : "with an app password"}${g.account ? ` as ${g.account}` : ""}. `
        + (g.at ? `Checked ${new Date(g.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}, ${g.starred || 0} starred.` : "Not checked yet."));
  const gmailBlock = [el("h3", {}, "Gmail"), status || el("p", {}, "Not connected. Star an email in Gmail and it becomes a task here."),
    el("div", { class: "inline" },
      !g.configured ? button("filled", "Set up Gmail", () => gmailWizard(), { icon: "mail" })
        : g.ok === false ? button("filled", "Fix it", () => gmailWizard(3)) : button("outlined", viaScript ? "Change the script address" : "Switch to the Google script (no password)", () => gmailWizard(viaScript ? 3 : 0)),
      viaScript ? button("text", "Disconnect", () => saveSettings({ gmail_bridge_url: "" }, "Gmail disconnected"), { cls: "danger", icon: "link_off" }) : null)];
  const mail = el("section", { class: "card", id: "card-email" }, el("h2", {}, "Email"),
    el("p", {}, "Star an email in Gmail and it becomes a task. Only the subject, sender, date and a link come across; the email itself stays in Gmail."),
    ...gmailBlock,
    el("div", { class: "grid2" },
      outlined("Starred Gmail goes to", select(S.streams.filter((x) => !x.archived).map((x) => [x.key, `${x.name} (${label(x.context)})`]),
        st.email_stream.gmail, (v) => saveSettings({ email_stream: { gmail: v } })))),
    switchRow("Completing a task archives the email too", st.email_done_archive, (v) => saveSettings({ email_done_archive: v })),
    g.configured ? el("div", {}, button("tonal", "Check Gmail now", () => act("POST", "api/email/sync"), { icon: "sync" })) : null,
    el("h3", {}, "Outlook"),
    el("p", {}, (em.outlook && em.outlook.at)
      ? `Flagged emails last arrived ${new Date(em.outlook.at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}.`
      : "Not connected yet. Flagged Outlook emails can be sent in with the stimworld.import_email action."),
    el("div", { class: "grid2" },
      outlined("Flagged Outlook goes to", select(S.streams.filter((x) => !x.archived).map((x) => [x.key, `${x.name} (${label(x.context)})`]),
        st.email_stream.outlook, (v) => saveSettings({ email_stream: { outlook: v } })))));

  const asana = asanaCard();

  const more = el("section", { class: "card" }, el("h2", {}, "More"),
    el("div", { class: "inline" },
      button("tonal", "Sync to-do lists now", () => act("POST", "api/sync", undefined, "Synced with Home Assistant"), { icon: "sync" }),
      button("outlined", "Archived tasks", showArchive, { icon: "archive" }),
      button("outlined", "Recent activity", showActivity, { icon: "history" })),
    el("div", { id: "more-list" }),
    el("p", { class: "empty" }, `Stimworld ${S.version}. Keys: 1 Today, 2 Week, 3 Streams, 4 Settings, N add, / search, H W B switch (A auto), P pomodoro, D dark or light, Ctrl+Z undo, Ctrl+S sync a task, Esc close.`));

  // Each card folds to its name and a one-line summary; Connections stays open as the overview.
  const asanaCfg = (S.settings.asana || {});
  const asanaSt = S.asana_status || {};
  const onCals = o.calendar.filter((c) => ((st.calendars || {})[c.entity_id] || "off") !== "off").map((c) => `${c.name} (${label(st.calendars[c.entity_id])})`);
  const homeStreams = S.streams.filter((x) => !x.archived && x.context === "home").length;
  const workStreams = S.streams.filter((x) => !x.archived && x.context === "work").length;
  const gm = ((S.email_status || {}).gmail) || {};
  const folds = [
    [looks, "appearance", { auto: "Matches Home Assistant", light: "Light", dark: "Dark" }[ui.theme] || ""],
    [ctx, "home-work", `Work ${dayRange(st.working_days)}, ${st.work_start} to ${st.work_end}`],
    [cals, "calendars", onCals.length ? onCals.join(", ") : "None on Today"],
    [pomo, "pomodoro", `${p.focus} min focus, ${p.short_break} min break, ${p.long_break} min after ${p.rounds} rounds`],
    [notes, "notifications", st.notify_targets.length ? `To ${st.notify_targets.map((n) => n.replace("notify.mobile_app_", "").replace("notify.", "")).join(", ")}` : "Off: no phone chosen"],
    [mail, "email", gm.ok ? `Gmail connected${gm.account ? `: ${gm.account}` : ""}` : gm.configured ? "Gmail needs attention" : "Not set up"],
    [asana, "asana", asanaSt.enabled ? `On, ${asanaCfg.all_open ? "all open tasks" : "a slice"}` : asanaSt.configured ? "Connected, nothing coming in yet" : "Not set up"],
    [streams, "streams", `${homeStreams} Home, ${workStreams} Work`],
    [more, "more", `Stimworld ${S.version}`],
  ];
  view.replaceChildren(el("div", { class: "settings" }, connectionsCard(), ...folds.map(([card, id, summary]) => foldCard(card, id, summary))));
}

/* Work days as people say them: "Mon to Fri", or "Mon, Wed and Fri". */
function dayRange(days) {
  const d = [...days].sort((a, b) => a - b);
  if (!d.length) return "no days";
  if (d.length > 2 && d.every((x, i) => i === 0 || x === d[i - 1] + 1)) return `${DAYS[d[0]]} to ${DAYS[d[d.length - 1]]}`;
  const names = d.map((i) => DAYS[i]);
  return names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}` : names[0];
}

/* A Settings card folded to its title and summary; its body opens on click and stays open while you're here. */
function foldCard(card, id, summary) {
  if (!card) return null;
  if (!card.id) card.id = `card-${id}`;
  const name = card.id.replace(/^card-/, "");
  const open = ui.openCards.has(name);
  const h2 = card.querySelector(":scope > h2");
  const title = h2 ? h2.textContent : name;
  const body = el("div", { class: "card-body", id: `${card.id}-body` });
  for (const child of [...card.childNodes]) if (child !== h2) body.append(child);
  const head = el("button", { type: "button", class: "card-head", "aria-expanded": String(open), "aria-controls": body.id,
    onclick: () => { if (ui.openCards.has(name)) ui.openCards.delete(name); else ui.openCards.add(name); render(); } },
    el("span", { class: "card-title" }, el("h2", {}, title), summary ? el("small", {}, summary) : null), icon("expand_more"));
  body.hidden = !open;
  card.classList.add("fold");
  card.classList.toggle("open", open);
  card.replaceChildren(head, body);
  return card;
}

function moveStream(live, pos, dir) {
  const ids = live.map((s) => s.id);
  [ids[pos], ids[pos + dir]] = [ids[pos + dir], ids[pos]];
  act("POST", "api/streams/order", { ids });
}

async function showArchive() {
  const list = await api("GET", "api/archive");
  $("#more-list").replaceChildren(el("h3", {}, "Archived tasks"),
    list.length ? el("ul", { class: "list" }, list.map((i) => el("li", { class: "item" },
      el("span", { class: "rail-bar" }), el("span"), el("div", { class: "body" }, el("div", { class: "headline" }, i.title)),
      button("text", "Restore", () => act("POST", `api/items/${i.id}/reopen`, undefined, `Restored ${i.title}`).then(showArchive)))))
      : el("p", { class: "empty" }, "Nothing archived."));
}

const ACTIVITY = {
  created: "Added", changed: "Changed", completed: "Completed", restored: "Restored", archived: "Archived",
  deleted: "Deleted", undone: "Undid", markers: "Marked", moved: "Reordered", baseline: "Found on a list",
  appeared: "New on a list", left: "Left its list", back: "Back on its list", linked: "Linked to its list",
  source_changed: "Changed in Home Assistant", reminded: "Reminded", context: "Switched context",
  settings_changed: "Changed settings", stream_created: "Added a stream", stream_changed: "Changed a stream",
};
async function showActivity() {
  const list = await api("GET", "api/activity");
  $("#more-list").replaceChildren(el("h3", {}, "Recent activity"), el("ul", { class: "log" }, list.map((a) => el("li", {},
    el("time", {}, new Date(a.at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })),
    `${ACTIVITY[a.kind] || a.kind}${a.title ? `: ${a.title}` : ""}${a.kind === "context" ? `: ${label(a.data.choice)}` : ""}`))));
}

export { haOptions, renderSettings, saveSettings, settingsBusy };
