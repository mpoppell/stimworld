/* card (panel)
   For: the card for the place you've picked.
   Remember: one kind of card for a task, one for a ruin and one for the rest. */
import { selected, setSelected, shift } from "../world/chosen";
import { DATA, earns, isReclaimed, STAGE } from "../world/day";
import { focusOn } from "../world/focus";
import { $, esc, safeHref } from "../world/page";
import { places, taskOf } from "../world/places";
import { structName } from "../organisms/ruins/rebuild";
import { act } from "./actions";
import { takeDose } from "./clinicNote";
import { drawList, toggleList } from "./list";
import { bindStruct, structControls } from "./structControls";

const BACK = `<button id="close" class="back" type="button"><span aria-hidden="true">←</span> Today in the colony</button>`;
export function select(key: string | null) {
  const again = key === selected;
  if (key && key.startsWith("task:") && !taskOf(+key.slice(5))) key = null; // gone since (done elsewhere, or moved off Today)
  setSelected(key);
  const card = $("#list");
  document.body.classList.toggle("carded", !!key);
  if (!key) { card.classList.remove("detail"); drawList(); return; }
  const P = places[key] || {};
  if (P.group && !again) focusOn(P.group);
  card.classList.add("detail");
  if (key.startsWith("task:")) {
    const t = taskOf(+key.slice(5))!;
    const rows = [[t.stage === "built" ? "Earned" : "Earns", `${earns(t)} ${earns(t) === 1 ? "supply" : "supplies"}${t.stage === "built" ? "" : " when it's done"}`], ["Stream", t.stream], t.source && ["From", t.source], t.importance && t.importance !== "normal" && ["Importance", t.importance[0].toUpperCase() + t.importance.slice(1)],
      t.overdue && ["Overdue", "Yes"], t.carried && ["Carried over", "From an earlier day"], t.minutes && ["Time on it", `${t.minutes} min`],
      ["Stage", STAGE[t.stage]], t.due && ["Due", t.due], t.estimate && ["Estimate", `${t.estimate} min`],
      t.subtasks && ["Subtasks", `${t.subtasks.filter(Boolean).length} of ${t.subtasks.length} done`], t.waiting && ["Waiting on", t.waiting],
      ...DATA.tasks.filter((o) => (o.blocks || []).includes(t.id)).map((o) => ["Needs first", `${o.title}${o.stage === "built" ? " (done)" : ""}`])] .filter(Boolean);
    card.innerHTML = `${BACK}
      <div class="kind">${t.ctx === "home" ? "Home district" : "Work district"}${t.focus ? ", in focus" : ""}</div>
      <h2>${esc(t.title)}</h2>
      <dl>${rows.map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join("")}</dl>
      <div class="acts">
        ${t.stage === "built" ? `<button class="btn" type="button" data-act="reopen">Reopen</button>`
          : `<button class="btn main" type="button" data-act="done">Finish it</button>
             <button class="btn" type="button" data-act="shift">${shift && shift.id === t.id ? "Stop the shift" : "Start a 25 min shift"}</button>
             <button class="btn" type="button" data-act="focus">${t.focus ? "Take out of focus" : "Focus on it"}</button>`}
      </div>
      `;
  } else if (P.struct && P.struct.state !== "standing") {
    const S = P.struct;
    card.innerHTML = `${BACK}
      <div class="kind">${S.state === "cleared" ? "Cleared" : "Built by the colony"}</div><h2>${esc(structName(S))}</h2>
      <p style="margin:0;color:var(--soft);font-size:15px">${S.state === "cleared" ? "The rubble's gone. Choose what to build here." : `Where ${esc(P.title!.toLowerCase())} stood.`}</p>` + structControls(P);
    bindStruct(P, key);
  } else if (P.ruin) {
    const r = P.ruin, done = r.force ?? isReclaimed(r.R);
    card.innerHTML = `${BACK}
      <div class="kind">${done ? "Reclaimed" : "Abandoned, overgrown"}</div><h2>${esc(r.R.label)}</h2>
      
      <p style="margin:0;color:var(--soft);font-size:15px">${done ? (r.R.floors >= 2 ? "Cleared, repainted and turned into a vertical forest, with a garden on every balcony. It's part of the colony now." : "Cleared, clad in timber and given a garden roof. It's part of the colony now.") : "Abandoned and overgrown. Once the colony reclaims it, the overgrowth is cleared and it's rebuilt in timber. Preview it below."}</p>
      <div class="acts"><button class="btn" type="button" id="reclaimToggle">${done ? "Preview it abandoned" : "Preview it reclaimed"}</button>${r.force !== undefined ? `<button class="btn" type="button" id="reclaimReset">Back to real progress</button>` : ""}</div>`;
    $("#reclaimToggle").onclick = () => { r.force = !done; select(key); };

    if ($("#reclaimReset")) $("#reclaimReset").onclick = () => { delete r.force; select(key); };
    if (P.struct) { card.insertAdjacentHTML("beforeend", structControls(P)); bindStruct(P, key); }
  } else {
    card.innerHTML = `${BACK}
      <div class="kind">${esc(P.kind)}</div><h2>${esc(P.title)}</h2>
      <dl>${P.body!().map(([a, b]) => `<dt>${esc(a)}</dt><dd>${esc(b)}</dd>`).join("")}</dl>
      <p style="margin:0;color:var(--soft);font-size:15px">${esc(P.note)}</p>${P.open ? `<div class="acts"><button class="btn main" type="button" id="cardOpen">${esc(P.open.label)}</button></div>` : ""}${P.link && safeHref(P.link.href) ? `<div class="acts"><a class="btn${P.doses ? "" : " main"}" href="${esc(safeHref(P.link.href))}"${P.link.top ? ' target="_top"' : ""} style="display:inline-flex;align-items:center;text-decoration:none">${esc(P.link.label)}</a></div>` : ""}${P.tiers ? `
      <div class="acts" aria-label="Preview tiers">${[1, 2, 3].map((k) => `<button class="btn${k === P.tiers.get() ? " main" : ""}" type="button" data-ptier="${k}">Tier ${k}</button>`).join("")}${P.tiers.previewing() ? `<button class="btn" type="button" data-ptier="0">Back to real progress</button>` : ""}</div>` : ""}`;
    card.querySelectorAll("[data-ptier]").forEach((b: any) => (b.onclick = () => { P.tiers.set(+b.dataset.ptier); select(key); }));
    if (P.open) $("#cardOpen").onclick = P.open.fn;
    if (P.doses) { const due = DATA.doses.filter((x) => x.due && !x.taken); if (due.length) { card.querySelector("dl").insertAdjacentHTML("afterend", `<div class="acts">${due.map((x) => `<button class="btn main" type="button" data-dose="${esc(x.tracker)}">${esc(x.name)} taken</button>`).join("")}</div>`); card.querySelectorAll("[data-dose]").forEach((b: any) => (b.onclick = () => takeDose(b.dataset.dose))); } }
    if (P.struct) { card.insertAdjacentHTML("beforeend", structControls(P)); bindStruct(P, key); }
  }
  $("#close").onclick = () => { select(null); const b = document.querySelector<HTMLElement>(`#list button[data-key="${key}"]`); if (b) b.focus(); };
  card.querySelectorAll("[data-act]").forEach((b: any) => (b.onclick = () => act(b.dataset.act, +key.slice(5))));
  if (!again) { card.scrollTop = 0; $("#close").focus({ preventScroll: true }); }
  if (matchMedia("(max-width:899px)").matches) toggleList(true);
}
