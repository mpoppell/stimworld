import { api } from "./api.js";
import { toast } from "../atoms/toast.js";
import { render } from "../pages/render.js";

/* Stimworld, Material Design 3.
   One state from the server (GET api/state), redrawn on every change. Open screens hear about
   changes on api/stream. Unsaved edits in the task sheet survive redraws. */

let S = null;                     // the state from the server
let skew = 0;                     // server clock minus ours, ms
const store = {
  get(k, d) { try { return localStorage.getItem(k) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const ui = {
  openRefs: new Set(),  // someone else's Asana tasks opened up in a task's connections
  view: "today",
  openId: null,
  drafts: {},                     // item id -> {field: value} not yet saved
  quickCtx: store.get("sw.quickCtx", "home"),
  filter: "all",
  search: "",
  showAll: {},
  openCards: new Set(),           // Settings cards you have open
  theme: store.get("sw.theme", "auto"),   // auto (Home Assistant, else the system), light or dark
  sort: store.get("sw.sort", "mine"),     // mine (your order), score, updated or due
  asana: { draft: {}, preview: null, loading: false },
};

/* ================= state ================= */

function setState(data) {
  const fresh = { ...data };
  delete fresh.item; delete fresh.message;
  S = fresh;
  skew = new Date(S.now).getTime() - Date.now();
  if (data.message) toast(data.message);
  render();
}

let refreshing = null;
async function refresh() {
  if (refreshing) return refreshing;
  refreshing = api("GET", "api/state").then(setState).catch(() => {}).finally(() => { refreshing = null; });
  return refreshing;
}

function listen() {
  let poll = null;
  try {
    const es = new EventSource("api/stream");
    let timer = null;
    es.addEventListener("change", () => { clearTimeout(timer); timer = setTimeout(refresh, 120); });
    es.addEventListener("hello", () => { if (poll) { clearInterval(poll); poll = null; } });
    es.onerror = () => { if (!poll) poll = setInterval(refresh, 15000); };
  } catch {
    poll = setInterval(refresh, 15000);
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
}

export { S, listen, refresh, setState, skew, store, ui };
