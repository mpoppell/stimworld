/* outliner (tool)
   For: the list of models on the left.
   Remember: it can be searched. */
import { $, esc } from "../../world/page";
import type { Asset } from "../../world/types";
import { EDIT } from "../../world/view";
import { drawInspector } from "./inspector";
import { ASSETS, MODEL_TYPES, typeName } from "./models";
import { NOTES } from "./notes";
import { chooseModel } from "./show";

  
  const noteDot = (id: string) => { const v = (NOTES[id] || {}).v; return `<i class="dot ${v || ""}" aria-hidden="true"></i>`; };
export function drawOutliner() {
  const q = $("#edSearch").value.trim().toLowerCase();
  const match = (a: Asset) => !q || (a.name + " " + (a.sub || "") + " " + typeName[a.type]).toLowerCase().includes(q);
  $("#edTree").innerHTML = MODEL_TYPES.map(([tid, tname]) => {
    const all = ASSETS.filter((a) => a.type === tid), items = all.filter(match); if (!items.length) return "";
    const open = q ? true : EDIT.open.has(tid), fix = all.filter((a) => (NOTES[a.id] || {}).v === "fix").length, cur = !!(EDIT.sel && EDIT.sel.type === tid && !EDIT.sel.group);
    const row = (a: Asset) => `<li><button class="oRow" type="button" data-item="${esc(a.id)}" aria-current="${!!(EDIT.sel && EDIT.sel.item === a.id)}">${noteDot(a.id)}<span>${esc(a.name)}${a.sub ? `<small>${esc(a.sub)}</small>` : ""}</span></button></li>`;
    const groups = [...new Set(items.filter((a) => a.group).map((a) => a.group))];
    const body = !groups.length ? `<ul class="oItems">${items.map(row).join("")}</ul>` : `<ul class="oItems">${groups.map((g) => { const gi = items.filter((a) => a.group === g).sort((p, q) => (q.yard ? 1 : 0) - (p.yard ? 1 : 0)), key = tid + "|" + g, gopen = q ? true : EDIT.open.has(key), gcur = !!(EDIT.sel && EDIT.sel.type === tid && EDIT.sel.group === g), n = gi.filter((a) => !a.yard).length;
      return `<li><div class="oType oGroup"><button class="oExp" type="button" data-exp="${esc(key)}" aria-expanded="${gopen}" aria-label="${gopen ? "Hide" : "Show"} each ${esc(g.toLowerCase())}">▶</button><button class="oRow" type="button" data-group="${esc(key)}" aria-current="${gcur}">${noteDot("group:" + key)}<span>${esc(g)}<small>${n} in the valley${gi.length > n ? ", and a showcase" : ""}</small></span></button></div>${gopen ? `<ul class="oItems">${gi.map(row).join("")}</ul>` : ""}</li>`; }).join("")}${items.filter((a) => !a.group).map(row).join("")}</ul>`;
    return `<div class="oType"><button class="oExp" type="button" data-exp="${tid}" aria-expanded="${open}" aria-label="${open ? "Hide" : "Show"} the ${esc(tname.toLowerCase())}">▶</button>
      <button class="oRow" type="button" data-type="${tid}" aria-current="${cur}">${noteDot("type:" + tid)}<span>${esc(tname)}<small>${all.length} ${all.length === 1 ? "item" : "items"}${fix ? `, ${fix} need${fix === 1 ? "s" : ""} work` : ""}</small></span></button></div>
      ${open ? body : ""}`; }).join("");
  $("#edTree").querySelectorAll("[data-exp]").forEach((b: any) => (b.onclick = () => { const t = b.dataset.exp; if (EDIT.open.has(t)) EDIT.open.delete(t); else EDIT.open.add(t); drawOutliner(); }));
  $("#edTree").querySelectorAll("[data-type]").forEach((b: any) => (b.onclick = () => { EDIT.open.add(b.dataset.type); chooseModel({ type: b.dataset.type }); }));
  $("#edTree").querySelectorAll("[data-item]").forEach((b: any) => (b.onclick = () => chooseModel({ item: b.dataset.item })));
  $("#edTree").querySelectorAll("[data-group]").forEach((b: any) => (b.onclick = () => { const [t, g] = b.dataset.group.split("|"); chooseModel({ type: t, group: g }); }));
  drawInspector();
  const cur = $("#edTree [aria-current=true]"); if (cur && EDIT.scrollTo) { cur.scrollIntoView({ block: "nearest" }); EDIT.scrollTo = false; }
}
