import { eventWhen } from "../../app/state/agenda";
import { act, api } from "../../app/state/api";
import { S } from "../../app/state/store";
import { button, el, icon, iconButton } from "../atoms/dom.js";
import { END_ICON, closeConnect, connectDialog, openConnectEnd } from "./connect-dialog.js";
import { openEnd, openOutline } from "./outline.js";


/* ----- meetings: remembered once something connects to them ----- */
async function openMeeting(id) {
  const dlg = connectDialog();
  const data = await api("GET", `api/meetings/${id}`);
  if (!data) return;
  const m = data.meeting;
  const every = !!m.series_key;
  dlg.replaceChildren(
    el("div", { class: "wizard-head" }, el("h2", { id: "connect-title" }, m.title), iconButton("close", "Close", closeConnect)),
    el("div", { class: "wizard-body" },
      el("p", { class: "conn-explain" }, [m.sub, every ? "Every one" : null].filter(Boolean).join(" · ")),
      data.suggestions.length ? el("section", { class: "ol-group" }, el("h3", {}, "Is this it?"),
        el("ul", { class: "pick-list" }, data.suggestions.map((ev) => el("li", {},
          el("button", { type: "button", class: "state", onclick: () => act("POST", `api/meetings/${id}/match`, { event_id: ev.id, every }, `${m.title} is ${ev.title}`).then(() => openMeeting(id)) },
            icon("event"), el("span", { class: "t" }, ev.title, el("small", {}, eventWhen(ev)))))))) : null,
      endConnections(data.connections, { kind: "meeting", id, title: m.title }, () => openMeeting(id))),
    el("div", { class: "wizard-foot" }, el("span", { class: "spacer" }),
      button("text", "Show all", () => openOutline("meeting", id), { icon: "account_tree" }),
      button("tonal", "Connect", () => openConnectEnd({ kind: "meeting", id, title: m.title }, "connected", () => openMeeting(id)), { icon: "add_link" })));
  if (!dlg.open) dlg.showModal();
}

/* A calendar event: what's connected to this occasion and to every one of it, and Connect for each. */
async function openEventMeeting(ev) {
  const dlg = connectDialog();
  const repeats = !!ev.series_meeting || ((S.agenda && S.agenda.events) || []).filter((e) => e.series === ev.series).length > 1;
  const lists = [];
  for (const [mid, label] of [[ev.meeting, "This one"], [ev.series_meeting, "Every one"]]) {
    if (!mid) continue;
    const data = await api("GET", `api/meetings/${mid}`);
    if (data && data.connections.length) lists.push(el("section", { class: "ol-group" }, el("h3", {}, label),
      endConnections(data.connections, { kind: "meeting", id: mid, title: ev.title }, () => openEventMeeting(ev))));
  }
  const connectTo = async (every) => {
    const out = await act("POST", "api/meetings", { event_id: ev.id, every });
    if (out && out.meeting) openConnectEnd({ kind: "meeting", id: out.meeting.id, title: ev.title }, "connected");
  };
  dlg.replaceChildren(
    el("div", { class: "wizard-head" }, el("h2", { id: "connect-title" }, ev.title), iconButton("close", "Close", closeConnect)),
    el("div", { class: "wizard-body" }, el("p", { class: "conn-explain" }, eventWhen(ev)),
      lists.length ? lists : el("p", { class: "empty" }, "Nothing connected to it yet.")),
    el("div", { class: "wizard-foot" }, el("span", { class: "spacer" }),
      repeats ? button("text", "Connect to this one", () => connectTo(false), { icon: "add_link" }) : null,
      button("tonal", repeats ? "Connect to every one" : "Connect", () => connectTo(repeats), { icon: "add_link" })));
  if (!dlg.open) dlg.showModal();
}

/* A short list of connections (from Connections.for_end), each opening its end, with a way to remove it. */
function endConnections(entries, from, after) {
  if (!entries.length) return el("p", { class: "empty" }, "Nothing connected yet.");
  return el("ul", { class: "conn-list" }, entries.map((e) => el("li", { "data-kind": e.kind },
    icon(END_ICON[e.other.kind]),
    el("button", { type: "button", class: "t", onclick: () => openEnd(e.other) }, e.other.title,
      el("small", {}, [e.label, e.other.sub].filter(Boolean).join(" · "))),
    iconButton("close", `Remove the connection to ${e.other.title}`, async () => {
      await act("DELETE", `api/connections/${e.id}`, undefined, "Connection removed");
      if (after) after();
    }))));
}

export { openEventMeeting, openMeeting };
