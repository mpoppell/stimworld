import { S, ui } from "./store.js";
import { now, todayIso } from "./dates.js";


/* ================= which items to show ================= */

function inContext(item) {
  const ctx = S.context.context;
  if (ctx === "both" || !item.contexts.length) return true;
  return item.contexts.includes(ctx);
}
function matchesFilter(item) {
  const f = ui.filter;
  if (f === "done") return item.status === "done";
  // today's finished work stays in view, greyed, so the day's progress shows
  if (item.status === "done") return (f === "all" || f === "today") && item.completed_at >= `${todayIso()}T00:00`;
  if (f === "all") return true;
  if (f === "today") return item.today;
  return !!item[f];
}
function matchesSearch(item) {
  const q = ui.search.trim().toLowerCase();
  return !q || item.title.toLowerCase().includes(q) || (item.description || "").toLowerCase().includes(q);
}
function visibleItems() {
  const items = S.items.filter((i) => inContext(i) && matchesFilter(i) && matchesSearch(i));
  return ui.sort === "mine" ? items : sortItems(items, ui.sort);
}
/* Other orders than yours: by priority (your Asana fields' order), most recently updated, or due date. Ties keep your order. */
function sortItems(items, how) {
  const pos = new Map(items.map((it, n) => [it.id, n]));
  const key = {
    score: (i) => (i.source_rank ?? -Infinity),  // Asana's order from your fields
    updated: (i) => new Date(i.source_updated_at || i.updated_at || 0).getTime(),
    due: (i) => -(new Date(i.due || i.planned_day || "9999-12-31").getTime()),
  }[how];
  return [...items].sort((a, b) => (key(b) - key(a)) || (pos.get(a.id) - pos.get(b.id)));
}
function ago(iso) {
  if (!iso) return "";
  const mins = Math.round((now() - new Date(iso)) / 60000);
  if (mins < 2) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return d < 30 ? `${d} d ago` : new Date(iso).toLocaleDateString([], { day: "numeric", month: "short" });
}
/* "Untouched 3 weeks": for a task nobody has changed in two weeks or more, else nothing. */
function untouched(iso) {
  if (!iso) return null;
  const days = (now() - new Date(iso)) / 86400000;
  if (days < 14) return null;
  if (days < 60) return `Untouched ${Math.floor(days / 7)} weeks`;
  return `Untouched ${Math.floor(days / 30)} months`;
}

export { ago, inContext, untouched, visibleItems };
