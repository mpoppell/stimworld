/* live (world)
   For: the live link to Stimworld: the first data, asking for more, and where your layout and notes are kept.
   Remember: the page can run inside Stimworld, as a Claude artifact, or on its own with a sample day. */
import { changed } from "./changes";
import type { Live, Store } from "./types";

/* live from Stimworld
   When Stimworld serves this page it writes your live data into it (window.STIMWORLD, from /api/game): today's tasks,
   each stream's progress, days active, supplies earned, and readings from Home Assistant. The valley then keeps your
   layout and edit notes in Stimworld (api/game/doc/...) instead of this artifact's storage, and its buttons act on your
   real tasks. Opened anywhere else, it runs on the sample data above. */
/* Where the live data comes from:
   - SERVED: Stimworld's Valley view serves this page with your data written in (window.STIMWORLD) and its own API beside it.
   - the Claude artifact: your Home Assistant connector reaches the same Stimworld API (ha_manage_app, through Home
     Assistant's ingress), with your consent. The last answer is kept in this browser, so the valley opens straight
     onto your day and then refreshes.
   - neither: the sample day, nothing saved to Stimworld. */
export const SERVED = !!window.STIMWORLD;
export const SW = { slug: "46bb3d1f_stimworld", server: "Home Assistant", tool: "ha_manage_app", cache: "landfall-live" };
let CACHED_LIVE: Live = null;
if (!SERVED) try { CACHED_LIVE = JSON.parse(localStorage.getItem(SW.cache) || "null"); } catch (e) {}
export const LIVE: Live = window.STIMWORLD || CACHED_LIVE || null;
export let refreshLiveNow = () => {};
export const setRefreshLiveNow = (v: () => void) => (refreshLiveNow = v);
export const LINK: { state: string; at: Date | null; err?: string | null } = { state: SERVED ? "served" : "sample", at: null }; // what the settings menu says about the data
export function setLink(state: string, err?: string) {
  LINK.state = state; LINK.err = err || null; if (state === "live" || state === "served") LINK.at = new Date();
  changed();
}
/** True when what you do here is kept in Stimworld, not only tried on the sample day. */
export const isLive = () => !!LIVE && LINK.state !== "sample";
let MCP_P: Promise<any> | null = null;
export const mcpBridge = () => MCP_P || (MCP_P = (async () => {
  if (SERVED || !window.claude || !window.claude.use) return null;
  try { return await window.claude.use("mcp"); } catch (e: any) { return null; }
})());
export async function liveApi(path: string, opts: RequestInit = {}): Promise<any> {
  if (SERVED) return fetch(path, opts).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
  const mcp = await mcpBridge();
  if (!mcp) throw Object.assign(new Error("No connector here"), { code: "offline" });
  const input: any = { slug: SW.slug, path: "/" + path, method: opts.method || "GET" };
  if (opts.body) input.body = JSON.parse(String(opts.body));
  const r = await mcp.callTool(SW.server, SW.tool, input, { cache: false });
  const p = r && r.payload;
  if (!p || p.success === false || (p.status_code || 0) >= 300) throw Object.assign(new Error("Stimworld said no"), { code: "stimworld" });
  return p.response;
}
/* the valley's layout and edit notes: kept in Stimworld when live, in this artifact's own storage otherwise */
const SW_DOCS = { doc: (path: string) => ({
  get: async () => { const r = await liveApi("api/game/doc/" + path); return { exists: r.exists, data: () => r.data }; },
  set: (data: unknown) => liveApi("api/game/doc/" + path, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }) }) };
export async function getStore(): Promise<Store | null> {
  if (SERVED || (LIVE && await mcpBridge())) return SW_DOCS;
  return window.claude && window.claude.use ? window.claude.use("db") : null;
}
/* live: follow Stimworld. When your tasks change there (here, on your phone or in Asana), the readings and supplies
   update quietly; if today's tasks themselves changed, the valley redraws with them (or offers to, while you're busy). */
export const liveSig = (list: any[]) => JSON.stringify((list || []).map((t: any) => [t.id, t.stage, !!t.focus, t.title]).sort((a: any, b: any) => a[0] - b[0]));
export function keepLive(d: Live) { if (SERVED) return; try { localStorage.setItem(SW.cache, JSON.stringify(d)); } catch (e) {} }
