import { api } from "../../app/state/api";
import { button, el, icon, iconButton } from "../atoms/dom.js";
import { openPanel } from "./task-sheet.js";
import { END_ICON, closeConnect, connectDialog, openConnectEnd } from "./connect-dialog.js";
import { openMeeting } from "./meeting.js";
import { revealThing } from "../pages/blueprint.js";


/* ----- the outline: what's inside something and what it connects to, a level at a time ----- */
function openEnd(end) {
  closeConnect();
  if (end.kind === "task") openPanel(end.id);
  else if (end.kind === "thing") revealThing(end.id);
  else openMeeting(end.id);
}

async function openOutline(kind, id) {
  const dlg = connectDialog();
  const first = await api("GET", `api/outline/${kind}/${id}`);
  if (!first) return;
  const level = (data, path) => {
    const box = el("div", { class: "ol-level" });
    if (!data.groups.length) box.append(el("p", { class: "empty" }, "Nothing connected yet."));
    for (const g of data.groups) {
      const ul = el("ul", { class: "ol-rows" });
      for (const r of g.rows) {
        const key = `${r.end.kind}:${r.end.id}`;
        const li = el("li", { class: "ol-row" });
        const kids = el("div", { class: "ol-kids" });
        const name = el("button", { type: "button", class: "ol-name", onclick: () => openEnd(r.end) },
          icon(END_ICON[r.end.kind]), el("span", { class: "t" }, r.end.title,
            el("small", {}, [r.end.sub, r.shown_above ? "shown above" : r.inside ? `${r.inside} inside` : null].filter(Boolean).join(" · "))));
        let open = false;
        const toggle = r.shown_above || !r.inside ? el("span", { class: "ol-gap" })
          : el("button", { type: "button", class: "icon-btn state ol-toggle", "aria-expanded": "false", "aria-label": `Open ${r.end.title}`,
            onclick: async (e) => {
              const btn = e.currentTarget;
              open = !open;
              btn.setAttribute("aria-expanded", String(open));
              btn.setAttribute("aria-label", `${open ? "Close" : "Open"} ${r.end.title}`);
              btn.replaceChildren(icon(open ? "expand_more" : "chevron_right"));
              if (!open) { kids.replaceChildren(); return; }
              const here = path[path.length - 1];
              const next = await api("GET", `api/outline/${r.end.kind}/${r.end.id}?from=${here}&seen=${[...path, key].join(",")}`);
              if (next && open) kids.replaceChildren(level(next, [...path, key]));
            } }, icon("chevron_right"));
        li.append(el("div", { class: "ol-line" }, toggle, name), kids);
        ul.append(li);
      }
      box.append(el("section", { class: "ol-group" }, el("h3", {}, `${g.label} (${g.count})`), ul));
    }
    return box;
  };
  const top = first.top;
  dlg.replaceChildren(
    el("div", { class: "wizard-head" }, el("h2", { id: "connect-title" }, top.title), iconButton("close", "Close", closeConnect)),
    el("div", { class: "wizard-body outline" },
      el("p", { class: "conn-explain" }, [top.sub, "Open a row to see what's connected to it."].filter(Boolean).join(" · ")),
      level(first, [`${kind}:${id}`])),
    el("div", { class: "wizard-foot" }, el("span", { class: "spacer" }),
      button("tonal", "Connect", () => openConnectEnd({ kind, id, title: top.title }, "connected", () => openOutline(kind, id)), { icon: "add_link" })));
  if (!dlg.open) dlg.showModal();
}

export { openEnd, openOutline };
