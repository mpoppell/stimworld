/* api (state)
   For: asking the server for something (api), or changing something and showing the result (act).
   Remember: act already says why a change failed, so callers never need to. */
import { setState } from "./store";
import { toast } from "./toast";

/** What went wrong. `shown` means the person has already been told. */
export type Failure = Error & { status?: number; shown?: boolean };

export async function api(method: string, path: string, body?: unknown): Promise<any> {
  const res = await fetch(path, {
    method,
    headers: body !== undefined ? { "Content-Type": "application/json" } : {},
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { /* no answer to read */ }
  if (!res.ok) throw Object.assign(new Error(data?.detail || `Something went wrong (${res.status})`), { status: res.status });
  return data;
}

/** Make a change and take the fresh data it returns. `ok` is what to say when it worked. */
export async function act(method: string, path: string, body?: unknown, ok?: string | ((data: any) => string)): Promise<any> {
  try {
    const data = await api(method, path, body);
    if (data?.items) setState(data);
    if (ok) {
      const text = typeof ok === "function" ? ok(data) : ok;
      toast(text, { undo: Boolean(data?.undo) && /^(Completed|Archived|Deleted)/.test(text) });
    }
    return data;
  } catch (reason) {
    const err = reason as Failure;
    toast(err.message, { error: true });
    err.shown = true;
    throw err;
  }
}

// a change that failed has already said why, so it isn't also reported as a fault in the code
globalThis.addEventListener?.("unhandledrejection", (e) => { if ((e as PromiseRejectionEvent).reason?.shown) e.preventDefault(); });
