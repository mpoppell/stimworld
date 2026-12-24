/* pictures (tool)
   For: the pictures you add to a note.
   Remember: they're made smaller before they're saved. */
import { changed } from "../../world/changes";
import { LIVE } from "../../world/live";
import { PAL } from "../../atoms/palette";
import { toast } from "../../world/toast";
import { editStore, NOTES, saveNotes } from "./notes";

/* pictures attached to notes: each one its own document (review/img-<id>), shrunk to at most 1000 px as a JPEG,
   so the notes doc stays small; the note keeps the list of ids. Claude reads them from the same store. */
const PICTURES = new Map(), PICTURE_KEY = "landfall-pic-" + (LIVE ? "live-" : "");
export async function pictureData(pid: string): Promise<string | null> {
  if (PICTURES.has(pid)) return PICTURES.get(pid);
  let d = null; try { d = localStorage.getItem(PICTURE_KEY + pid); } catch (e) {}
  if (!d && editStore) { try { const sn = await editStore.doc("review/img-" + pid).get(); if (sn.exists) d = sn.data().data; } catch (e) {} }
  if (d) PICTURES.set(pid, d); return d;
}
function shrinkPicture(file: File) { return new Promise((ok, no) => { const url = URL.createObjectURL(file), im = new Image();
  im.onload = () => { const k = Math.min(1, 1000 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
    const cx = c.getContext("2d")!; cx.fillStyle = PAL.pureWhite; cx.fillRect(0, 0, c.width, c.height); cx.drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(url); ok(c.toDataURL("image/jpeg", 0.74)); };
  im.onerror = () => { URL.revokeObjectURL(url); no(new Error("That file isn't a picture this browser can open")); }; im.src = url; }); }
export async function attachPictures(id: string, files: File[]) {
  for (const f of files) { if (!f || !/^image\//.test(f.type)) continue;
    let data: any; try { data = await shrinkPicture(f); } catch (e: any) { toast(e.message); continue; }
    const pid = Date.now().toString(36) + Math.floor(Math.random() * 1e4).toString(36); PICTURES.set(pid, data);
    try { localStorage.setItem(PICTURE_KEY + pid, data); } catch (e) {} // best effort: the store is the real copy
    if (editStore) { try { await editStore.doc("review/img-" + pid).set({ data, at: Date.now(), item: id }); } catch (e: any) { toast("The picture couldn't be saved to Stimworld. It's kept in this browser for now."); } }
    const cur = NOTES[id] || {}; NOTES[id] = { ...cur, imgs: [...(cur.imgs || []), pid], at: Date.now() }; saveNotes(); }
  changed();
}
export function removePicture(id: string, pid: string) {
  const cur = NOTES[id] || {}; NOTES[id] = { ...cur, imgs: (cur.imgs || []).filter((x: string) => x !== pid), at: Date.now() }; saveNotes(); changed();
  try { localStorage.removeItem(PICTURE_KEY + pid); } catch (e) {} if (editStore) editStore.doc("review/img-" + pid).set({ removed: true, at: Date.now() }).catch(() => {});
}
/** The pictures in what was pasted, if any. */
export const pastedPictures = (data: DataTransfer) => [...data.items].filter((it) => it.kind === "file" && /^image\//.test(it.type)).map((it) => it.getAsFile()!);
