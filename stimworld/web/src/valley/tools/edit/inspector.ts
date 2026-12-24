/* inspector (tool)
   For: the panel for the chosen model: what to look for, your verdict and your note.
   Remember: placing it is in placeBlock. */
import { $, esc } from "../../world/page";
import { EDIT } from "../../world/view";
import { RUIN_TYPES } from "../../organisms/ruins/kinds";
import { byId, MODEL_TYPES } from "./models";
import { NOTES, saveNotes, VERDICT } from "./notes";
import { wirePictures } from "./pictures";
import { addBlock, placeBlock, wireAdd, wirePlace } from "./placeBlock";
import { chooseModel, frameChosen, setViewMode, showChosen } from "./show";

export function drawInspector() {
  const el = $("#edInsp"), sel = EDIT.sel, key = JSON.stringify(sel); if (el.dataset.sel !== key) { el.scrollTop = 0; el.dataset.sel = key; }
  $("#editor").classList.toggle("detail", !!(EDIT.adding || (sel && EDIT.cur.length)));
  if (EDIT.adding) { el.innerHTML = addBlock(); wireAdd(); return; }
  if (!sel || !EDIT.cur.length) { el.innerHTML = ""; return; }
  const isType = !!sel.type, isGroup = !!sel.group, a = isType ? null : EDIT.cur[0], id = isGroup ? `group:${sel.type}|${sel.group}` : isType ? "type:" + sel.type : a.id, st = NOTES[id] || {};
  const T = MODEL_TYPES.find(([t]) => t === (isType ? sel.type : a.type))!;
  const RT = isGroup ? RUIN_TYPES.find((x) => x.name === sel.group)! : null;
  const note = isGroup ? (RT ? RT.note : T[2]) : isType ? T[2] : a.note || T[2];
  const vc: Record<string, number> = {}; if (isGroup) EDIT.cur.forEach((x: any) => { if (!x.yard && x.sub) vc[x.sub] = (vc[x.sub] || 0) + 1; });
  const variantsLine = isGroup && Object.keys(vc).length > 1 ? `<p><b>Variants:</b> ${Object.entries(vc).sort((p, q) => q[1] - p[1]).map(([v, n]) => `${esc(v.toLowerCase())} (${n})`).join("; ")}</p>` : "";
  const variants = a && a.variants ? a.variants : null;
  el.innerHTML = `<button class="back" id="edBack" type="button"><span aria-hidden="true">←</span> All models</button><div class="kind">${isGroup ? esc(T[1]) + `: all ${EDIT.cur.filter((x: any) => !x.yard).length}, together` : isType ? `All ${EDIT.cur.length}, together` : esc(T[1]) + (a.sub ? ", " + esc(a.sub.toLowerCase()) : "")}</div>
    <h3>${esc(isGroup ? sel.group : isType ? T[1] : a.name)}</h3>${isType ? `<p>${esc(note)}</p>${variantsLine}` : `<details class="look"><summary>What to look for</summary><p>${esc(note)}</p></details>`}
    <div class="acts"><button class="btn" type="button" id="edFrame">Frame it</button><button class="btn" type="button" id="edMode">${EDIT.mode === "alone" ? "Show it in the valley" : "See it on its own"}</button>${a && a.twin && byId[a.twin] ? `<button class="btn" type="button" id="edTwin">${esc(a.twinLabel)}</button>` : ""}</div>
    ${variants ? `<div class="acts" role="group" aria-label="Variant">${variants.map((v: any, i: any) => `<button class="btn${v.on() ? " main" : ""}" type="button" data-var="${i}" aria-pressed="${v.on()}">${esc(v.label)}</button>`).join("")}</div>` : ""}
    ${a && a.preview ? `<div class="vlabel">${esc(a.preview.label)}</div><label class="preview"><input type="range" id="edPrev" min="${a.preview.min}" max="${a.preview.max}" step="${a.preview.step}" value="${a.preview.get()}" aria-label="${esc(a.preview.label)}"><output id="edPrevOut">${a.preview.get()}</output></label><p style="margin:0">${esc(a.preview.hint)}</p>` : ""}
    ${placeBlock(a)}
    <div class="vlabel">Does it look right?</div>${st.v === "actioned" ? `<p class="actioned"><i class="dot actioned" aria-hidden="true"></i>Actioned, for review: check it, then pick a verdict</p>` : ""}
    <div class="acts" role="group" aria-label="Verdict">${Object.entries(VERDICT).map(([v, n]) => `<button class="btn${st.v === v ? " main" : ""}" type="button" data-v="${v}" aria-pressed="${st.v === v}">${n}</button>`).join("")}</div>
    <label class="vlabel" style="display:block">Notes for Claude<textarea id="edNotes" rows="3" placeholder="What to change, keep or try. You can paste a picture here too.">${esc(st.n || "")}</textarea></label>
    <div class="pics" id="edPics">${(st.imgs || []).map((pid: any) => `<span class="pic" role="button" tabindex="0" data-pic="${pid}" aria-label="Open the picture"><img alt="Picture for Claude"><button class="x" data-unpic="${pid}" aria-label="Remove the picture">×</button></span>`).join("")}
      <label class="addpic">Add a picture<input type="file" id="edPicFile" accept="image/*" multiple></label></div>`;
  $("#edFrame").onclick = frameChosen; wirePlace(a);
  const pv = $("#edPrev"); if (pv) pv.oninput = () => { a.preview.set(+pv.value); $("#edPrevOut").textContent = pv.value; if (!EDIT.restore.includes(a.preview.reset)) EDIT.restore.push(a.preview.reset); };
  $("#edMode").onclick = () => setViewMode(EDIT.mode === "alone" ? "valley" : "alone");
  if ($("#edTwin")) $("#edTwin").onclick = () => chooseModel({ item: a.twin }, false);
  el.querySelectorAll("[data-var]").forEach((b: any) => (b.onclick = () => { variants[+b.dataset.var].set(); showChosen(); drawInspector(); }));
  el.querySelectorAll("[data-v]").forEach((b: any) => (b.onclick = () => { const cur = NOTES[id] || {}, v = cur.v === b.dataset.v ? undefined : b.dataset.v; NOTES[id] = { ...cur, v, at: Date.now() }; saveNotes();
    el.querySelectorAll("[data-v]").forEach((x: any) => { const on = x.dataset.v === v; x.classList.toggle("main", on); x.setAttribute("aria-pressed", String(on)); });
    const row = isGroup ? document.querySelector(`#edTree [data-group="${CSS.escape(sel.type + "|" + sel.group)}"] .dot`) : isType ? $(`#edTree [data-type="${sel.type}"] .dot`) : document.querySelector(`#edTree [data-item="${CSS.escape(a.id)}"] .dot`); if (row) row.className = "dot " + (v || ""); }));
  wirePictures(id);
  $("#edNotes").oninput = (e: any) => { NOTES[id] = { ...(NOTES[id] || {}), n: e.target.value, at: Date.now() }; saveNotes(); };
  // (no redraw on change: the outliner stays put, so a click on it right after typing still lands)
}
