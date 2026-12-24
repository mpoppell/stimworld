import { completeTask as completeItem } from "../../app/state/tasks";
import { register as reg, thingById } from "../../app/state/things";
import { startTimer } from "../../app/state/timer";
import { act, api } from "../../app/state/api";
import { addDays, ago, duration, todayIso } from "../../app/state/dates";
import { streamById } from "../../app/state/filters";
import { IMPORTANCE, MARKERS, SOURCE_NAMES, label } from "../../app/state/names";
import { S, changed as render, setState, ui } from "../../app/state/store";
import { toast } from "../../app/state/toast";
import { $, button, chip, el, icon, iconButton, isPhone, outlined, seg, smallChip } from "../atoms/dom.js";
import { settingsBusy } from "../pages/settings.js";
import { asanaNote, connectionsSection } from "./connections.js";
import { openDialog } from "../../app/state/dialogs";
import { filesFor, filesStrip } from "../molecules/files.js";
import { renderThingPanel } from "./thing-sheet.js";
import { pointMapAt } from "./floor-map.js";


/* ================= task sheet ================= */

function leavePanel() {
  // Stimworld's own fields save themselves; edits waiting for Sync to … are the only thing to lose
  const id = ui.openId;
  if (!id) return true;
  const waiting = pendingSyncApps(id);
  if (waiting.length && !confirm(`Leave without syncing your changes to ${waiting.join(" and ")}?`)) return false;
  clearPendingSync(id);
  flushSave(id);
  return true;
}
function openPanel(id) {
  if (ui.openId && ui.openId !== id && !leavePanel()) return;
  ui.openId = id;
  ui.openThingId = null;
  render();
}
function openThingPanel(id) {
  if (ui.openId && !leavePanel()) return;
  ui.openId = null;
  ui.openThingId = id;
  render();
  pointMapAt(id);
}
function closePanel() {
  if (!leavePanel()) return;
  ui.openId = null;
  ui.openThingId = null;
  ui.sheetFull = false;
  ui.streamsOpen = false;
  render();
}
function draft(id) { return ui.drafts[id] || (ui.drafts[id] = {}); }
function dirty(id) { return ui.drafts[id] && Object.keys(ui.drafts[id]).length > 0; }
function val(item, field) {
  const d = ui.drafts[item.id];
  return d && field in d ? d[field] : item[field];
}
function itemNow(id) { return S.items.find((i) => i.id === id); }
// Stimworld's own fields (and what goes to Home Assistant with them) save as you edit: typing after
// a pause or when you leave the field, everything else straight away.
const TYPED = new Set(["title", "description", "link"]);
function setDraft(item, field, value) {
  const d = draft(item.id);
  const cur = itemNow(item.id) || item;
  if (JSON.stringify(value ?? "") === JSON.stringify(cur[field] ?? "")) delete d[field];
  else d[field] = value;
  scheduleSave(item.id, TYPED.has(field) ? 900 : 0);
}
const saving = {};  // item id -> { timer, busy, again }
function scheduleSave(id, wait) {
  const st = saving[id] || (saving[id] = {});
  clearTimeout(st.timer);
  saveStatus(id, dirty(id) ? "Unsaved changes" : null);
  if (dirty(id)) st.timer = setTimeout(() => savePanel(id), wait);
}
function flushSave(id) {
  const st = saving[id];
  if (st) clearTimeout(st.timer);
  if (dirty(id)) savePanel(id);
}
function saveStatus(id, text) {
  const box = document.getElementById("save-status");
  if (!box || ui.openId !== id) return;
  box.textContent = text || autoSaveNote(itemNow(id));
}
function autoSaveNote(item) {
  const ha = item && (item.syncs || []).some((x) => x.app === "Home Assistant");
  return ha ? "Saves and syncs to Home Assistant as you edit" : "Saves as you edit";
}
function panelEditing() {
  const a = document.activeElement;
  return a && a.closest && a.closest("#panel") && a.matches("input, textarea, select");
}

function renderPanel() {
  const panel = $("#panel");
  const item = ui.openId ? S.items.find((i) => i.id === ui.openId) : null;
  const scrim = $("#scrim");
  const thing = !item && ui.openThingId ? thingById(ui.openThingId) : null;
  if (thing) { renderThingPanel(panel, scrim, thing); return; }
  ui.openThingId = null;
  if (!item) {
    ui.openId = null;
    panel.hidden = true;
    scrim.hidden = true;
    document.body.classList.remove("sheet-open");
    return;
  }
  if (panelEditing() && panel.dataset.id === String(item.id)) { panel.dataset.stale = "1"; return; }
  const scroll = panel.dataset.id === String(item.id) ? panel.scrollTop : 0;
  panel.dataset.id = item.id;
  panel.dataset.stale = "";
  panel.hidden = false;
  scrim.hidden = window.innerWidth >= 840;
  document.body.classList.add("sheet-open");
  const timing = S.timer.status !== "idle" && S.timer.item_id === item.id;
  const open = item.status === "open";

  const phone = isPhone();
  const head = el("div", { class: "head" }, phone ? el("div", { class: "grab", "aria-hidden": "true" }) : null,
    el("h2", {}, open ? "Task" : "Completed task"),
    item.link ? el("a", { href: item.link, target: item.link.startsWith("/") ? "_top" : "_blank", rel: "noopener", class: "icon-btn state",
      title: item.link_app ? `Open in ${item.link_app}` : SOURCE_NAMES[item.source] ? `Open in ${SOURCE_NAMES[item.source]}` : "Open link",
      "aria-label": item.link_app ? `Open in ${item.link_app}` : SOURCE_NAMES[item.source] ? `Open in ${SOURCE_NAMES[item.source]}` : "Open link" }, icon(item.kind === "email" ? "mail" : "open_in_new")) : null,
    iconButton("close", "Close (Esc)", closePanel));
  const acts = el("div", { class: "acts" },
    open ? button("filled", "Complete", () => completeItem(item), { icon: "check" })
      : button("filled", "Restore", () => act("POST", `api/items/${item.id}/reopen`, undefined, `Restored ${item.title}`), { icon: "undo" }),
    open && !timing ? button("tonal", "Pomodoro", () => startTimer("pomodoro", item.id), { icon: "play_arrow" }) : null,
    open && phone ? button("outlined", "Plan", () => openDialog("when", { item }), { icon: "schedule" }) : null,
    open && !timing && !phone ? button("outlined", "Timer", () => startTimer("timer", item.id), { icon: "timer" }) : null,
    timing ? button("tonal", "Stop timer", () => act("POST", "api/timer/stop", undefined, "Timer stopped"), { icon: "stop" }) : null);
  const markers = el("div", { class: `chips markers${phone ? " scroll-row" : ""}` }, MARKERS.map(([m, text, ic]) => chip(text, {
    marker: m, pressed: !!item[m], disabled: !open, icon: ic,
    onclick: () => act("POST", `api/items/${item.id}/markers`, { [m]: !item[m] }),
  })));

  const form = el("form", { onsubmit: (e) => { e.preventDefault(); flushSave(item.id); } });
  const autoFields = new Set((item.syncs || []).filter((x) => x.how === "auto").flatMap((x) => x.fields));
  const syncMark = (field, text) => autoFields.has(field)
    ? el("span", { class: "sync-mark", title: `${text} syncs to Home Assistant as you edit` }, text, icon("sync")) : text;
  // the title: saved here as you edit, or, for an app that takes it with Sync to … (Asana), waiting for that
  const titleApp = (item.syncs || []).find((x) => x.how === "manual" && x.fields.includes("title"));
  let titleField;
  if (titleApp) {
    const app = titleApp.app;
    const waiting = (syncDrafts[item.id] || {})[`${app}:__title__`];
    titleField = outlined(
      el("span", { class: "sync-mark manual", title: `Goes to ${app} when you press Sync to ${app} (Ctrl+S)` }, "Title", el("span", { class: "app-tag" }, app)),
      el("input", { value: waiting ? waiting.text : item.title, maxlength: "300",
        oninput: (e) => { setSyncDraft(item, app, "__title__", e.target.value, item.title); titleField.classList.toggle("pending", e.target.value !== item.title); } }),
      "big");
    titleField.classList.toggle("pending", !!waiting);
  } else {
    titleField = outlined(syncMark("title", "Title"), el("input", { value: val(item, "title"), maxlength: "300",
      oninput: (e) => setDraft(item, "title", e.target.value), onblur: () => flushSave(item.id) }), "big");
  }
  form.append(el("div", { class: "title-block" }, titleField, syncsLine(item)));
  const notes = el("textarea", { rows: "4", oninput: (e) => setDraft(item, "description", e.target.value), onblur: () => flushSave(item.id) });
  notes.value = val(item, "description") || "";
  form.append(outlined(syncMark("description", "Notes"), notes));
  for (const n of item.source_notes || []) form.append(asanaNote(item, n));

  // streams: toggle any number; tap a chosen one again to make it the main one
  const chosen = val(item, "streams");
  const primary = val(item, "primary_stream_id");
  const pick = el("div", { class: "group" }, el("span", { class: "label" }, "Streams"));
  const allStreams = !phone || ui.streamsOpen;
  if (!allStreams) {  // on a phone: just the ones it's in, and Change for the rest
    pick.append(el("div", { class: "chips" },
      chosen.map((sid) => streamById(sid)).filter(Boolean).map((s) => smallChip(`${s.name}${s.id === primary && chosen.length > 1 ? " (main)" : ""}`, s.color)),
      button("text", "Change", () => { ui.streamsOpen = true; renderPanelForce(); }, { icon: "edit" })));
  }
  for (const ctx of allStreams ? ["home", "work"] : []) {
    pick.append(el("div", { class: "sub" }, label(ctx)), el("div", { class: "chips" },
      S.streams.filter((x) => x.context === ctx && !x.archived).map((s) => {
        const on = chosen.includes(s.id);
        return chip(s.name, {
          pressed: on, dot: s.color,
          title: on && primary !== s.id ? "Tap again to make this the main stream" : on ? "Main stream. Tap again to remove." : "",
          trail: on && primary === s.id && chosen.length > 1 ? icon("star", "star") : null,
          onclick: () => {
            let next = [...val(item, "streams")];
            let prim = val(item, "primary_stream_id");
            if (!on) { next.push(s.id); if (!next.includes(prim)) prim = s.id; }
            else if (prim !== s.id) prim = s.id;
            else if (next.length > 1) { next = next.filter((x) => x !== s.id); prim = next[0]; }
            setDraft(item, "streams", next);
            setDraft(item, "primary_stream_id", prim);
            renderPanelForce();
          },
        });
      })));
  }
  form.append(pick);



  form.append(el("div", { class: "group" }, el("span", { class: "label" }, "Importance"),
    seg(IMPORTANCE, val(item, "importance"), (v) => { setDraft(item, "importance", v); renderPanelForce(); })));

  const planned = val(item, "planned_day") || "";
  const dayChip = (text, iso) => chip(text, { pressed: planned === (iso || ""), onclick: () => { setDraft(item, "planned_day", iso); renderPanelForce(); } });
  form.append(el("div", { class: "group" },
    outlined("Planned for", el("input", { type: "date", value: planned, onchange: (e) => setDraft(item, "planned_day", e.target.value || null) })),
    el("div", { class: "chips" }, dayChip("Today", todayIso()), dayChip("Tomorrow", addDays(todayIso(), 1)), planned ? chip("Clear", { onclick: () => { setDraft(item, "planned_day", null); renderPanelForce(); } }) : null)));

  form.append(connectionsSection(item));
  if (reg().files_ready || filesFor(`task:${item.id}`).length) {
    form.append(el("div", { class: "group" }, el("span", { class: "label" }, "Files"), filesStrip(`task:${item.id}`, item.title)));
  }

  // More details: reminder, link, where it came from, time logged and history, folded until you open it
  const remind = val(item, "remind_at");
  const facts = el("div", { class: "facts" });
  if (duration(item.seconds)) facts.append(el("div", {}, `Time logged: ${duration(item.seconds)}${duration(item.seconds_today) ? `, ${duration(item.seconds_today)} today` : ""}`));
  if (item.source === "ha_todo") facts.append(el("div", {}, `On the Home Assistant list ${item.todo_entity}${item.syncing ? ", sending changes" : ""}`));
  if (item.source === "asana") {
    const bits = [];
    if (item.source_projects && item.source_projects.length) bits.push(`In ${item.source_projects.join(", ")}`);
    if (item.source_updated_at) bits.push(`changed in Asana ${ago(item.source_updated_at)}`);
    facts.append(el("div", {}, `${bits.join(", ")}. Completing it here completes it in Asana; deleting it only hides it here.`));
  }
  if (item.kind === "email") {
    facts.append(el("div", {}, `Email from ${item.email_from || "someone"}${item.email_received ? `, ${new Date(item.email_received).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}` : ""}`));
    if (item.source === "gmail") facts.append(el("div", {}, S.settings.email_done_archive
      ? "Completing it unstars and archives the email. Deleting it unstars it." : "Completing or deleting it unstars the email."));
  }
  facts.append(el("div", {}, `Added ${new Date(item.created_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}`));
  if (item.completed_at) facts.append(el("div", {}, `Completed ${new Date(item.completed_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}${item.completed_by === "source" ? " in Home Assistant" : ""}`));
  const extra = el("div", { class: "more-body" },
    outlined("Remind me on my phone at", el("input", { type: "datetime-local", value: remind ? remind.slice(0, 16) : "",
      onchange: (e) => setDraft(item, "remind_at", e.target.value || null) })),
    outlined("Link", el("input", { type: "url", value: val(item, "link") || "", placeholder: "https://",
      oninput: (e) => setDraft(item, "link", e.target.value || null), onblur: () => flushSave(item.id) })));
  if (item.source === "asana") {
    const fields = [item.source_score_field && item.source_score != null ? [item.source_score_field, String(item.source_score)] : null,
      item.source_status ? ["Status", item.source_status] : null, ...Object.entries(item.source_fields || {})].filter(Boolean);
    if (fields.length) extra.append(el("dl", { class: "src-fields", "aria-label": "From Asana" }, fields.flatMap(([k, v]) => [el("dt", {}, k), el("dd", {}, v)])));
  }
  extra.append(facts);
  const hints = [remind ? `reminder ${new Date(remind).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}` : "",
    val(item, "link") && item.source === "local" ? "link" : "", duration(item.seconds) ? `${duration(item.seconds)} logged` : "",
    item.source === "asana" ? "Asana fields" : item.kind === "email" ? "email" : ""].filter(Boolean);
  form.append(el("details", { class: "more", open: !!ui.moreOpen, ontoggle: (e) => { ui.moreOpen = e.target.open; } },
    el("summary", {}, icon("expand_more"), el("span", {}, "More details"), hints.length ? el("small", {}, hints.join(", ")) : null),
    extra));
  const manual = manualSyncApps(item);
  const waitingNow = pendingSyncApps(item.id).length > 0;
  form.append(el("div", { class: "save-line" },
    manual.length ? button("filled", `Sync to ${manual.join(" and ")}`, () => syncPanel(item.id),
      { icon: "sync", id: "sync-btn", disabled: !waitingNow, title: "Ctrl+S" }) : null,
    manual.length ? el("small", { id: "sync-hint" }, waitingNow ? "Ctrl+S syncs" : `Nothing waiting for ${manual.join(" and ")}`) : null,
    el("small", { id: "save-status", class: "save-status" }, dirty(item.id) ? "Unsaved changes" : autoSaveNote(item))));

  form.append(el("div", { class: "foot" },
    open ? button("text", "Archive", () => act("POST", `api/items/${item.id}/archive`, undefined, `Archived ${item.title}`), { icon: "archive" }) : el("span"),
    button("text", "Delete", () => act("POST", `api/items/${item.id}/delete`, undefined, `Deleted ${item.title}`).then(() => { delete ui.drafts[item.id]; ui.openId = null; render(); }), { icon: "delete", cls: "danger" })));

  if (phone) {
    // title first, then what you'd tap: Complete, Pomodoro, Plan, and the markers in one sliding row
    form.firstChild.after(acts, markers);
    panel.replaceChildren(head, form);
  } else panel.replaceChildren(head, acts, markers, form);
  panel.classList.toggle("full", phone && !!ui.sheetFull);
  panel.scrollTop = scroll;
}
function renderPanelForce() {
  const a = document.activeElement;
  if (a && a.closest && a.closest("#panel")) a.blur();
  renderPanel();
}

async function savePanel(id) {
  const st = saving[id] || (saving[id] = {});
  if (st.busy) { st.again = true; return; }
  const d = ui.drafts[id];
  const item = itemNow(id);
  if (!d || !Object.keys(d).length || !item) return;
  const sent = { ...d };
  if ("title" in sent && !String(sent.title).trim()) {  // a title being retyped: wait for it
    delete sent.title;
    if (!Object.keys(sent).length) { saveStatus(id, "Give the task a title"); return; }
  }
  const body = { ...sent };
  if ("primary_stream_id" in body) { body.primary_stream = body.primary_stream_id; delete body.primary_stream_id; }
  if (body.remind_at) body.remind_at = `${body.remind_at}:00`;
  body.expected = {};
  for (const f of ["title", "description"]) if (f in sent) body.expected[f] = item[f];
  st.busy = true;
  saveStatus(id, "Saving…");
  try {
    const data = await api("PATCH", `api/items/${id}`, body);
    const now = ui.drafts[id] || {};
    // forget only what went: anything typed while it was on its way stays, to be saved next
    for (const [k, v] of Object.entries(sent)) if (JSON.stringify(now[k]) === JSON.stringify(v)) delete now[k];
    if (data && data.items) setState(data);
    saveStatus(id, dirty(id) ? "Unsaved changes" : "Saved");
  } catch (err) {
    toast(err.message, { error: true });
    saveStatus(id, "Not saved");
    st.busy = false;
    return;  // the draft is kept; the next edit tries again
  }
  st.busy = false;
  if (st.again || dirty(id)) { st.again = false; scheduleSave(id, 0); }
}

/* ----- edits that wait for Sync to … (another app's own fields) ----- */

const syncDrafts = {};  // item id -> { "Asana:Notes": { app, name, text } }
function manualSyncApps(item) {
  return [...new Set((item.syncs || []).filter((x) => x.how === "manual").map((x) => x.app))];
}
function pendingSyncApps(id) {
  return [...new Set(Object.values(syncDrafts[id] || {}).map((x) => x.app))];
}
function clearPendingSync(id) { delete syncDrafts[id]; }
function setSyncDraft(item, app, name, text, original) {
  const d = syncDrafts[item.id] || (syncDrafts[item.id] = {});
  const key = `${app}:${name}`;
  if (text === (original || "")) delete d[key];
  else d[key] = { app, name, text };
  if (!Object.keys(d).length) delete syncDrafts[item.id];
  const btn = document.getElementById("sync-btn");
  const hint = document.getElementById("sync-hint");
  const waiting = pendingSyncApps(item.id).length > 0;
  if (btn) btn.disabled = !waiting;
  if (hint) hint.textContent = waiting ? "Ctrl+S syncs" : `Nothing waiting for ${manualSyncApps(item).join(" and ")}`;
}
async function syncPanel(id) {
  flushSave(id);
  const edits = Object.entries(syncDrafts[id] || {});
  if (!edits.length) return;
  const apps = pendingSyncApps(id);
  try {
    for (const [key, e] of edits) {
      if (e.app === "Asana" && e.name === "__title__") await act("POST", "api/asana/title", { item: id, title: e.text });
      else if (e.app === "Asana") await act("POST", "api/asana/notes", { item: id, name: e.name, text: e.text });
      delete syncDrafts[id][key];
    }
    delete syncDrafts[id];
    ui.noteEditing = null;
    toast(`Synced to ${apps.join(" and ")}`);
    renderPanelForce();
  } catch { /* the snackbar says why; what didn't go is kept */ }
}

/* "Syncs: Home Assistant, Wellbeing" under the title; each app says what goes across. */
function syncsLine(item) {
  const both = (item.syncs || []).filter((x) => x.how !== "in");
  const from = (item.syncs || []).filter((x) => x.how === "in");
  if (!both.length && !from.length) return null;
  const name = (x) => el("span", { class: "sync-app", title: x.what, tabindex: "0" }, x.app);
  const join = (list) => list.flatMap((x, i) => (i ? [", ", name(x)] : [name(x)]));
  return el("small", { class: "syncs-line" },
    ...(both.length ? ["Syncs: ", ...join(both)] : []),
    both.length && from.length ? " · " : null,
    ...(from.length ? ["From: ", ...join(from)] : []));
}

document.addEventListener("focusout", () => {
  setTimeout(() => {
    if (ui.settingsPending && ui.view === "settings" && !settingsBusy()) { ui.settingsPending = false; render(); }
    const panel = $("#panel");
    if (panel.dataset.stale === "1" && !panelEditing()) renderPanel();
  }, 0);
});

export { closePanel, dirty, flushSave, openPanel, openThingPanel, panelEditing, pendingSyncApps, renderPanel, renderPanelForce, setSyncDraft, syncDrafts, syncPanel };
