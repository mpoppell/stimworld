/* files (state)
   For: photos, receipts and manuals on a task, place or thing. They're kept in Airtable, with a small picture here.
   Remember: an owner is "task:12" or "thing:3". Pictures are made smaller before they go. */
import { act } from "./api";
import { register } from "./things";
import { toast } from "./toast";

export const FILE_KINDS = ["Photo", "Receipt", "Warranty", "Manual", "Model"];
const LARGEST = 5 * 1024 * 1024;

export type FileOwner = `${"task" | "thing"}:${number}`;
export type StoredFile = { id: number; owner: string; kind: string; name: string; url: string | null; thumb: boolean };

export const filesFor = (owner: FileOwner) => (register().files as StoredFile[]).filter((f) => f.owner === owner);
export function removeFile(file: StoredFile): void {
  if (confirm(`Remove ${file.name}? It's deleted from Airtable too.`)) act("DELETE", `api/files/${file.id}`, undefined, `Removed ${file.name}`);
}

export async function addFile(owner: FileOwner, file: File, kind: string, title: string): Promise<void> {
  const image = file.type.startsWith("image/");
  if (!image && file.size > LARGEST) { toast("That file is over Airtable's 5 MB limit", { error: true }); return; }
  toast(`Adding ${file.name}…`);
  try {
    const data = image ? await smaller(file, 2400, 0.85) : await asBase64(file);
    const thumb = image ? await smaller(file, 320, 0.72) : null;
    const name = `${kind}: ${title}`;
    await act("POST", "api/files", {
      owner, kind, name, data, thumb, filename: image ? `${file.name.replace(/\.[^.]+$/, "")}.jpg` : file.name,
      content_type: image ? "image/jpeg" : file.type || "application/octet-stream",
    }, `Added ${name}`);
  } catch (err) { toast((err as Error).message, { error: true }); }
}

/** A picture as a JPEG no wider or taller than `most`, in base64. */
async function smaller(file: File, most: number, quality: number): Promise<string> {
  const img = new Image(), address = URL.createObjectURL(file);
  try {
    img.src = address;
    await img.decode().catch(() => { throw new Error("That picture couldn't be read"); });
    const scale = Math.min(1, most / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", quality).split(",")[1];
  } finally { URL.revokeObjectURL(address); }
}
function asBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(new Error("That file couldn't be read"));
    reader.readAsDataURL(file);
  });
}
