/* live (tool)
   For: keeping the valley in step with Stimworld while it's open.
   Remember: it changes the data, then only what the change touches. */
import { changed } from "../world/changes";
import { selected } from "../world/chosen";
import { applyWell, DATA } from "../world/day";
import { keepLive, LIVE, liveApi, liveSig, mcpBridge, SERVED, setLink, setRefreshLiveNow, SW } from "../world/live";
import { toastLater } from "../world/toast";
import { EDIT } from "../world/view";
import { batteryBar } from "../organisms/battery";
import { rebuildClinic } from "../organisms/clinic";
import { rebuildGazebo } from "../organisms/gazebo/gazebo";

export function startLive() {
  if (LIVE) {
    let liveT: any = null, offered = false;
    const refreshLive = async (first?: boolean) => {
      let d;
      try { d = await liveApi("api/game"); } catch (e: any) { if (!SERVED) setLink(e.code === "offline" ? "offline" : "offline", e.code); return; }
      keepLive(d); setLink(SERVED ? "served" : "live");
      const newTasks = liveSig(d.tasks) !== liveSig(DATA.tasks);
      if (newTasks && first && !selected && !EDIT.on) { try { sessionStorage.setItem("landfall-reloaded", "1"); } catch (e) {} location.reload(); return; } // the copy this opened with was out of date
      Object.assign(LIVE, d); applyWell(d); rebuildClinic(); rebuildGazebo(); DATA.points = d.points; DATA.day = d.day; DATA.finished = d.finished; DATA.streamDone = d.streamDone; DATA.meetings = d.meetings; DATA.upcoming = d.upcoming || [];
      DATA.power = { battery: d.power.battery, solar: d.power.solar, grid: null }; DATA.weather = d.weather || null; DATA.dee = d.dee || null;
      if (batteryBar) batteryBar.scale.y = Math.max(0.02, (DATA.power.battery || 0) / 100);
      if (EDIT.refreshSupplies) EDIT.refreshSupplies(); changed();
      if (newTasks && !offered) { offered = true; toastLater("Your tasks have changed in Stimworld", () => location.reload(), "Show them"); setTimeout(() => (offered = false), 60000); }
    };
    setRefreshLiveNow(() => refreshLive());
    if (SERVED) {
      try { const es = new EventSource("api/stream"); es.addEventListener("change", () => { clearTimeout(liveT); liveT = setTimeout(refreshLive, 1500); }); } catch (e) {}
      setInterval(refreshLive, 5 * 60 * 1000); // readings like the battery change without Stimworld changing
    } else {
      setLink("waiting");
      let once = false; try { once = sessionStorage.getItem("landfall-reloaded") === "1"; sessionStorage.removeItem("landfall-reloaded"); } catch (e) {}
      refreshLive(!once).catch(() => {});
      setInterval(() => { if (!document.hidden) refreshLive(); }, 60 * 1000); // no live stream through the connector: look again each minute
    }
  } else if (!SERVED) {
    /* the first visit with the connector: once Stimworld answers, open again on your own day */
    (async () => {
      const mcp = await mcpBridge(); if (!mcp) { setLink("sample"); return; }
      setLink("waiting");
      try { const d = await liveApi("api/game"); keepLive(d); if (localStorage.getItem(SW.cache)) { sessionStorage.setItem("landfall-reloaded", "1"); location.reload(); } }
      catch (e: any) { setLink("sample", e.code); }
    })();
  }
}
