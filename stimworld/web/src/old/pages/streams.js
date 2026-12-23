import { S, ui } from "../state/store.js";
import { STREAM_LIMIT } from "../state/names.js";
import { $, button, el, icon, iconButton, isPhone } from "../atoms/dom.js";
import { label } from "../state/lookup.js";
import { visibleItems } from "../state/filters.js";
import { row } from "../molecules/task-row.js";
import { render } from "./render.js";
import { section } from "../molecules/section.js";
import { focusQuick, previewQuick } from "../organisms/quick-add.js";


function viewStreams() {
  const items = visibleItems();
  const ctx = S.context.context;
  const groups = ctx === "both" ? ["home", "work"] : [ctx];
  const frag = el("div");
  for (const g of groups) {
    const streams = S.streams.filter((s) => s.context === g && !s.archived);
    if (ctx === "both") frag.append(el("h2", { class: `group-name ${g}` }, icon(g), label(g)));
    // streams with nothing in them shrink to one line underneath, still there to drop on or add to
    const busy = streams.filter((s) => items.some((i) => i.streams.includes(s.id)));
    const quiet = streams.filter((s) => !busy.includes(s));
    if (busy.length) frag.append(el("div", { class: "board" }, busy.map((s) => streamColumn(s, items))));
    if (quiet.length) {
      frag.append(el("div", { class: "quiet-streams" }, el("span", { class: "label" }, busy.length ? "Nothing open in" : "Nothing open yet in"),
        quiet.map((s) => el("section", { class: "stream-pill", "aria-label": `${s.name}, nothing open`, "data-zone": `stream:${s.id}`,
          title: `Drag a task here to move it to ${s.name}` },
        el("span", { class: "dot", style: { background: s.color } }), el("span", { class: "name" }, s.name),
        s.todo_entity ? el("span", { class: "sync", title: `Kept in step with ${s.todo_entity}` }, icon("sync")) : null,
        iconButton("add", `Add a task to ${s.name}`, () => addInStream(s)),
        el("ul", { class: "list" })))));
    }
  }
  const loose = items.filter((i) => !i.streams.length);
  if (loose.length) frag.append(section("Without a stream", loose));
  return frag;
}

function streamColumn(s, items) {
  const mine = items.filter((i) => i.streams.includes(s.id));
  const open = mine.filter((i) => i.status === "open");
  const done = mine.filter((i) => i.status === "done");
  const all = ui.showAll[s.id];
  const shown = all ? open : open.slice(0, STREAM_LIMIT);
  // on a phone each stream folds to its header; tap it to open (it stays a place to drop a task)
  const folded = isPhone() && !(ui.openStreams || {})[s.id];
  const toggle = () => { ui.openStreams = { ...(ui.openStreams || {}), [s.id]: folded }; render(); };
  const col = el("section", { class: `stream${folded ? " folded" : ""}`, "aria-label": s.name, "data-zone": `stream:${s.id}`,
    oncontextmenu: (e) => { e.preventDefault(); addInStream(s); } },
  el("header", isPhone() ? { role: "button", tabindex: "0", "aria-expanded": String(!folded), onclick: (e) => { if (!e.target.closest("button")) toggle(); },
    onkeydown: (e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); toggle(); } } } : {},
    el("span", { class: "dot", style: { background: s.color } }),
    el("h3", {}, s.name),
    el("span", { class: "count" }, open.length ? `${open.length} open` : ""),
    iconButton("add", `Add a task to ${s.name}`, () => addInStream(s)),
    isPhone() ? icon(folded ? "expand_more" : "expand_less") : null));
  if (folded) { col.append(el("ul", { class: "list" })); return col; }
  if (s.todo_entity) {
    const st = (S.todo_status || {})[s.todo_entity];
    col.append(el("div", { class: `linked${st && !st.ok ? " bad" : ""}` }, icon("sync"),
      st && !st.ok ? st.error : `Kept in step with ${s.todo_entity}`));
  }
  col.append(el("ul", { class: "list" }, shown.map((i) => row(i)), done.map((i) => row(i))));
  if (!open.length && !done.length) col.append(el("p", { class: "empty drop-hint" }, "Nothing open. Drag a task here to move it to this stream."));
  if (open.length > STREAM_LIMIT) {
    col.append(button("text", all ? "Show fewer" : `Show ${open.length - STREAM_LIMIT} more`, () => { ui.showAll[s.id] = !all; render(); }));
  }
  return col;
}

function addInStream(s) {
  const input = $("#quick-input");
  const tag = `#${s.key}`;
  if (!input.value.includes(tag)) input.value = `${input.value.trim()} ${tag} `.trimStart();
  focusQuick();
  previewQuick();
}

export { viewStreams };
