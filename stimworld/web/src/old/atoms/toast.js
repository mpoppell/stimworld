import { $, button, el } from "./dom.js";
import { act } from "../state/api.js";


let toastTimer = null;
function toast(text, opts = {}) {
  if (!text) return;
  const t = $("#toast");
  t.replaceChildren(el("span", {}, text));
  if (opts.undo) t.append(button("text", "Undo", () => { t.className = "snackbar"; act("POST", "api/undo"); }));
  if (opts.action) t.append(button("text", opts.action[0], () => { t.className = "snackbar"; opts.action[1](); }));
  t.className = `snackbar show${opts.error ? " error" : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.className = `snackbar${opts.error ? " error" : ""}`; }, opts.error ? 7000 : opts.undo || opts.action ? 8000 : 3000);
}

export { toast };
