/* api (state)
   For: asking the server for something (api, or ask to also say if it failed), or changing something and showing the result (act).
   Remember: act already says why a change failed, so callers never need to. Addresses are relative, such as api/items:
   inside Home Assistant, a leading slash would reach Home Assistant, not Stimworld. */
import { setState } from "./store";
import { toast } from "./toast";

/** What went wrong. `shown` means the person has already been told. */
export type Failure = Error & { status?: number; shown?: boolean };

export async function api(method: string, path: string, body?: unknown): Promise<any> {
  // always relative: inside Home Assistant the page lives under its ingress path, and "/api" would be Home Assistant's own
  const res = await fetch(path.replace(/^\/+(?=api\b)/, ""), {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* no answer to read */ }
  if (!res.ok) throw Object.assign(new Error(data?.detail || `Something went wrong (${res.status})`), { status: res.status });
  return data;
}

/** Ask, and say so on screen if it failed. For the first step of a change that act() finishes. */
export async function ask(method: string, path: string, body?: unknown): Promise<any> {
  try { return await api(method, path, body); }
  catch (reason) {
    const err = reason as Failure;
    toast(err.message, { error: true });
    err.shown = true;
    throw err;
  }
}

/** Make a change and take the fresh data it returns. `ok` is what to say when it worked. */
export async function act(method: string, path: string, body?: unknown, ok?: string | ((data: any) => string)): Promise<any> {
  const data = await ask(method, path, body);
  if (data?.items) setState(data);
  if (ok) {
    const text = typeof ok === "function" ? ok(data) : ok;
    toast(text, { undo: Boolean(data?.undo) && /^(Completed|Archived|Deleted)|\d+ tasks?$/.test(text) });  // the changes the server can undo, a change to many tasks too
  }
  return data;
}

// a change that failed has already said why, so it isn't also reported as a fault in the code
globalThis.addEventListener?.("unhandledrejection", (e) => { if ((e as PromiseRejectionEvent).reason?.shown) e.preventDefault(); });
