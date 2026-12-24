/* NotePictures (tool)
   For: the pictures on a note: seeing one large, adding some and removing them.
   Remember: making them smaller and saving them is in pictures. */
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import styles from "./NotePictures.module.css";
import { attachPictures, pictureData, removePicture } from "./pictures";

/** One picture, filling the screen. Escape or a press closes it. */
function Large({ data, onClose }: { data: string; onClose: () => void }) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } };
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, [onClose]);
  return createPortal(<div id="picView" className={styles.large} role="dialog" aria-label="Picture" onClick={onClose}><img alt="Picture for Claude" src={data} /></div>, document.querySelector(".valley")!);
}
function Picture({ pid, onOpen, onRemove }: { pid: string; onOpen: (data: string) => void; onRemove: () => void }) {
  const [data, setData] = useState<string | null | undefined>();
  useEffect(() => { // until it's found, it's looked for again whenever something changes
    if (data) return;
    let here = true; pictureData(pid).then((d) => here && setData(d)); return () => { here = false; };
  });
  const open = () => { if (data) onOpen(data); };
  return (
    <span className={styles.picture} role="button" tabIndex={0} data-pic={pid} aria-label="Open the picture" title={data === null ? "This picture isn't in this browser or Stimworld" : undefined}
      onClick={open} onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && e.target === e.currentTarget) { e.preventDefault(); open(); } }}>
      <img alt="Picture for Claude" src={data || undefined} />
      <button type="button" data-unpic={pid} aria-label="Remove the picture" onClick={(e) => { e.stopPropagation(); onRemove(); }}>×</button>
    </span>
  );
}

export function NotePictures({ id, pids }: { id: string; pids: string[] }) {
  const [large, setLarge] = useState<string | null>(null);
  return (
    <div className={styles.pictures} id="edPics">
      {pids.map((pid) => <Picture key={pid} pid={pid} onOpen={setLarge} onRemove={() => removePicture(id, pid)} />)}
      <label className={styles.add}>Add a picture<input type="file" id="edPicFile" accept="image/*" multiple onChange={(e) => { attachPictures(id, [...e.target.files!]); e.target.value = ""; }} /></label>
      {large && <Large data={large} onClose={() => setLarge(null)} />}
    </div>
  );
}
