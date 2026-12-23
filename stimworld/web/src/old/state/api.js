import { toast } from "../atoms/toast.js";
import { setState } from "./store.js";


async function api(method, path, body) {
  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* empty */ }
  if (!res.ok) {
    const err = new Error((data && data.detail) || `Something went wrong (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

/* Run a change, take the fresh state it returns, report errors in the snackbar. */
async function act(method, path, body, ok) {
  try {
    const data = await api(method, path, body);
    if (data && data.items) setState(data);
    if (ok) {
      const msg = typeof ok === "function" ? ok(data) : ok;
      toast(msg, { undo: !!(data && data.undo) && /^(Completed|Archived|Deleted)/.test(msg) });
    }
    return data;
  } catch (err) {
    toast(err.message, { error: true });
    err.shown = true;  // already in the snackbar
    throw err;
  }
}
// A failed change has already said why in the snackbar; don't report it again as an uncaught error.
window.addEventListener("unhandledrejection", (e) => { if (e.reason && e.reason.shown) e.preventDefault(); });

export { act, api };
