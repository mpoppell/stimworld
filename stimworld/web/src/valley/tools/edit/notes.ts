/* notes (tool)
   For: your notes on each model, and saving them.
   Remember: they're kept in Stimworld, so Claude can read them later. */
import { getStore, LIVE } from "../../world/live";
import { EDIT } from "../../world/view";
import { ASSETS, MODEL_TYPES } from "./models";
import { drawOutliner } from "./outliner";

  
  const NOTES_KEY = "landfall-notes" + (LIVE ? "-live" : "");
export let NOTES: Record<string, any> = {}, notesSavedAt = 0, editStore: any = null, notesTimer: any;
export const setEditStore = (v: any) => (editStore = v);
try { const j = JSON.parse(localStorage.getItem(NOTES_KEY) || "null"); if (j) { NOTES = j.notes || {}; notesSavedAt = j.savedAt || 0; } } catch (e) {}
{ // bring across notes from the old in-game review list, once
  let old = {}; try { old = JSON.parse(localStorage.getItem("landfall-review") || "{}"); } catch (e) {}
  const MAP: Record<string, string> = { hauler: "ship", ruin: "type:abandoned", forest: "type:reclaimed", rebuild: "type:reclaimed", farm: "type:abandoned", bridges: "type:bridges", walls: "type:abandoned", clinic: "clinic", power: "power", roads: "roads", railway: "prop:railway", trees: "trees", sky: "sky" };
  let moved = false;
  Object.entries(old).forEach(([id, st]: [string, any]) => { if (!st || (!st.v && !st.n) || st.moved) return; const to = id.startsWith("home-") ? "home:" + id.slice(5) : MAP[id]; if (!to) return;
    const cur = NOTES[to] || {}; NOTES[to] = { v: cur.v || st.v, n: [cur.n, st.n].filter(Boolean).join("\n"), at: Date.now() }; st.moved = true; moved = true; });
  if (moved) { notesSavedAt = Date.now(); try { localStorage.setItem("landfall-review", JSON.stringify(old)); localStorage.setItem(NOTES_KEY, JSON.stringify({ notes: NOTES, savedAt: notesSavedAt })); } catch (e) {} }
}
export function saveNotes() {
  notesSavedAt = Date.now(); const doc = { notes: NOTES, savedAt: notesSavedAt };
  try { localStorage.setItem(NOTES_KEY, JSON.stringify(doc)); } catch (e) {}
  clearTimeout(notesTimer); notesTimer = setTimeout(() => { if (editStore) editStore.doc("review/notes").set(doc).catch(() => {}); }, 700);
}
export function loadNotes() {
  (async () => { try { const db = await getStore(); if (!db) return; editStore = db;
    const snap = await db.doc("review/notes").get();
    if (snap.exists) { const r = snap.data(); if ((r.savedAt || 0) > notesSavedAt) { NOTES = r.notes || {}; notesSavedAt = r.savedAt; try { localStorage.setItem(NOTES_KEY, JSON.stringify(r)); } catch (e) {} if (EDIT.on) drawOutliner(); } else if (notesSavedAt > (r.savedAt || 0)) saveNotes(); }
    else if (Object.keys(NOTES).length) saveNotes(); } catch (e) {} })();
}
export const VERDICT = { ok: "Looks right", fix: "Needs work", unsure: "Not sure" }, STATUS: Record<string, string> = { ...VERDICT, actioned: "Actioned, for review" }; // Claude marks a note "actioned" once it's done
export function notesText() {
  const lines: any[] = [];
  MODEL_TYPES.forEach(([tid, tname]) => { const rows = [];
    const t = NOTES["type:" + tid]; if (t && (t.v || t.n)) rows.push(`- All ${tname.toLowerCase()}: ${STATUS[t.v] || "No verdict"}${t.n ? ". " + t.n.trim() : ""}`);
    ASSETS.filter((a) => a.type === tid).forEach((a) => { const st = NOTES[a.id]; if (st && (st.v || st.n)) rows.push(`- ${a.name}${a.sub ? ` (${a.sub})` : ""}: ${STATUS[st.v] || "No verdict"}${st.n ? ". " + st.n.trim() : ""}${st.imgs && st.imgs.length ? ` [${st.imgs.length} picture${st.imgs.length > 1 ? "s" : ""}]` : ""}`); });
    if (rows.length) lines.push(tname + ":", ...rows); });
  return lines.length ? "Landfall review notes:\n" + lines.join("\n") : "";
}
