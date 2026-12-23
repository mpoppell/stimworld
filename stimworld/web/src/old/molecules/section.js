import { ui } from "../state/store.js";
import { button, el } from "../atoms/dom.js";
import { row } from "./task-row.js";
import { render } from "../pages/render.js";


function section(title, items, empty, zone, limit = 0) {
  const all = !limit || ui.showAll[`section:${zone}`] || items.length <= limit;
  const shown = all ? items : items.slice(0, limit);
  const box = el("section", { "data-zone": zone || null }, el("h3", { class: "section-title" }, limit && items.length > limit ? `${title} (${items.length})` : title));
  const list = el("ul", { class: "list" }, shown.map((i) => row(i)));
  if (items.length || zone) box.append(list);
  if (!items.length) box.append(el("p", { class: `empty${zone ? " drop-hint" : ""}` }, empty || "Nothing here."));
  if (limit && items.length > limit) {
    box.append(button("text", all ? "Show fewer" : `Show ${items.length - limit} more`, () => { ui.showAll[`section:${zone}`] = !all; render(); }));
  }
  return box;
}

export { section };
