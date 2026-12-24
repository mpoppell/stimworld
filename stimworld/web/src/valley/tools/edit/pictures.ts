/* pictures (tool)
   For: the pictures you add to a note.
   Remember: they're made smaller before they're saved. */
import { LIVE } from "../../world/live";
import { $ } from "../../world/page";
import { EDIT } from "../../world/view";
import { PAL } from "../../atoms/palette";
import { toast } from "../../panels/toast";
import { drawInspector } from "./inspector";
import { editStore, NOTES, saveNotes } from "./notes";

/* pictures attached to notes: each one its own document (review/img-<id>), shrunk to at most 1000 px as a JPEG,
   so the notes doc stays small; the note keeps the list of ids. Claude reads them from the same store. */
const PICTURES = new Map(), PICTURE_KEY = "landfall-pic-" + (LIVE ? "live-" : "");
async function pictureData(pid: string) {
  if (PICTURES.has(pid)) return PICTURES.get(pid);
  let d = null; try { d = localStorage.getItem(PICTURE_KEY + pid); } catch (e) {}
  if (!d && editStore) { try { const sn = await editStore.doc("review/img-" + pid).get(); if (sn.exists) d = sn.data().data; } catch (e) {} }
  if (d) PICTURES.set(pid, d); return d;
}
function shrinkPicture(file: File) { return new Promise((ok, no) => { const url = URL.createObjectURL(file), im = new Image();
  im.onload = () => { const k = Math.min(1, 1000 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    const cx = c.getContext("2d")!; cx.fillStyle = PAL.pureWhite; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.74)); };
  im.onerror = () => { URL.revokeObjectURL(url); no(new Error("That file isn't a picture this browser can open")); }; im.src = url; }); }
async function attachPictures(id: string, files: File[]) {
  for (const f of files) { if (!f || !/^image\//.test(f.type)) continue;
    let data: any; try { data = await shrinkPicture(f); } catch (e: any) { toast(e.message); continue; }
    const pid = Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); PICTURES.set(pid, data);
    try { localStorage.setItem(PICTURE_KEY + pid, data); } catch (e) {} // best effort: the store is the real copy
    if (editStore) { try { await editStore.doc("review/img-" + pid).set({ data, at: Date.now(), item: id }); } catch (e: any) { toast("The picture couldn't be saved to Stimworld. It's kept in this browser for now."); } }
    const cur = NOTES[id] || {}; NOTES[id] = { ...cur, imgs: [...(cur.imgs || []), pid], at: Date.now() }; saveNotes(); }
  if (EDIT.on) drawInspector();
}
function viewPicture(d: string) { const v = document.createElement("div"); v.id = "picView"; v.setAttribute("role", "dialog"); v.setAttribute("aria-label", "Picture");
  v.innerHTML = `<img alt="Picture for Claude" src="${d}">`; const close = () => { v.remove(); removeEventListener("keydown", esc2, true); }, esc2 = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  v.onclick = close; addEventListener("keydown", esc2, true); document.body.appendChild(v); }
export function wirePictures(id: string) {
  const box = $("#edPics"); if (!box) return;
  box.querySelectorAll("[data-pic]").forEach(async (el: any) => { const pid = el.dataset.pic, d = await pictureData(pid); if (d) el.querySelector("img").src = d; else el.title = "This picture isn't in this browser or Stimworld";
    el.onclick = (e: any) => { if (e.target.closest("[data-unpic]")) return; if (d) viewPicture(d); }; el.onkeydown = (e: any) => { if ((e.key === "Enter" || e.key === " ") && d) { e.preventDefault(); viewPicture(d); } }; });
  box.querySelectorAll("[data-unpic]").forEach((b: any) => (b.onclick = (e: any) => { e.stopPropagation(); const pid = b.dataset.unpic, cur = NOTES[id] || {};
    NOTES[id] = { ...cur, imgs: (cur.imgs || []).filter((x: any) => x !== pid), at: Date.now() }; saveNotes();
    try { localStorage.removeItem(PICTURE_KEY + pid); } catch (er) {} if (editStore) editStore.doc("review/img-" + pid).set({ removed: true, at: Date.now() }).catch(() => {}); drawInspector(); }));
  $("#edPicFile").onchange = (e: any) => { attachPictures(id, [...e.target.files]); e.target.value = ""; };
  $("#edNotes").onpaste = (e: any) => { const fs = [...(e.clipboardData?.items || [])].filter((it) => it.kind === "file" && /^image\//.test(it.type)).map((it) => it.getAsFile()); if (fs.length) { e.preventDefault(); attachPictures(id, fs); } };
}
