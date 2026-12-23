import { register as reg } from "../../app/state/things";
import { act } from "../../app/state/api";
import { ui } from "../../app/state/store";
import { toast } from "../../app/state/toast";
import { button, el, icon, iconButton } from "../atoms/dom.js";


/* ----- Files: photos, receipts, warranties and manuals, kept in Airtable with a thumbnail here ----- */

const FILE_KINDS = ["Photo", "Receipt", "Warranty", "Manual", "Model"];
function filesFor(owner) { return (reg().files || []).filter((f) => f.owner === owner); }

function shrinkImage(file, max, quality) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.naturalWidth * scale));
      c.height = Math.max(1, Math.round(img.naturalHeight * scale));
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", quality).split(",")[1]);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That picture couldn't be read")); };
    img.src = url;
  });
}
function readBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.onerror = () => reject(new Error("That file couldn't be read"));
    r.readAsDataURL(file);
  });
}

async function uploadFile(owner, file, kind, label) {
  const image = file.type.startsWith("image/");
  if (!image && file.size > 5 * 1024 * 1024) { toast("That file is over Airtable's 5 MB limit", { error: true }); return; }
  toast(`Adding ${file.name}…`);
  try {
    const data = image ? await shrinkImage(file, 2400, 0.85) : await readBase64(file);
    const thumb = image ? await shrinkImage(file, 320, 0.72) : null;
    const name = `${kind}: ${label}`;
    await act("POST", "api/files", { owner, kind, name, filename: image ? file.name.replace(/\.[^.]+$/, "") + ".jpg" : file.name,
      content_type: image ? "image/jpeg" : (file.type || "application/octet-stream"), data, thumb }, `Added ${name}`);
  } catch (err) { toast(err.message || String(err), { error: true }); }
}

/* The files on a task, place or thing, and a way to add one. */
function filesStrip(owner, label) {
  const mine = filesFor(owner);
  const ready = reg().files_ready;
  const st = (ui.fileKind = ui.fileKind || {});
  const kind = st[owner] || "Photo";
  const input = el("input", { type: "file", accept: "image/*,application/pdf", hidden: true,
    onchange: (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) uploadFile(owner, f, kind, label); } });
  return el("div", { class: "files" },
    mine.length ? el("ul", { class: "file-list", "aria-label": "Files" }, mine.map((f) => el("li", { class: "file" },
      el("a", { href: f.url || "#", target: "_blank", rel: "noopener", title: `${f.name}: open in Airtable` },
        f.thumb ? el("img", { src: `api/files/${f.id}/thumb`, alt: f.name, loading: "lazy" }) : el("span", { class: "file-ic" }, icon("description")),
        el("span", { class: "file-kind" }, f.kind)),
      iconButton("close", `Remove ${f.name}`, async () => {
        if (!confirm(`Remove ${f.name}? It's deleted from Airtable too.`)) return;
        await act("DELETE", `api/files/${f.id}`, undefined, `Removed ${f.name}`);
      }, "file-x")))) : null,
    ready ? el("div", { class: "file-add" },
      el("select", { "aria-label": "Kind of file", onchange: (e) => { st[owner] = e.target.value; } },
        FILE_KINDS.map((k) => el("option", { value: k, selected: k === kind }, k))),
      input, button("text", "Add file", () => input.click(), { icon: "add_photo_alternate" }))
      : el("small", { class: "file-hint" }, "To add photos and receipts, put your Airtable token and base in the Stimworld app's Configuration."));
}

export { filesFor, filesStrip };
