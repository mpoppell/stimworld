/* FloorMap (organism)
   For: the Floor Map app's page inside the Blueprint, linked to places by room.
   Remember: once it's been shown it's kept, only hidden, because loading it again is slow. Without the
   Floor Map app there's no page to show, so it says how to get one instead of an empty frame. */
import { useEffect, useRef, useState } from "react";
import { Help } from "../atoms/Help";
import { mapRoomOf } from "../state/floor-map";
import { openThing } from "../state/sheet";
import { useStore } from "../state/store";
import { register } from "../state/things";
import { toast } from "../state/toast";
import styles from "./FloorMap.module.css";

/** `page` is the map's address. Only the gallery needs another. */
export function FloorMap({ shown, page = "/local/floor_map/index.html?embed=stimworld" }: { shown: boolean; page?: string }) {
  const { ui } = useStore();
  const [loaded, setLoaded] = useState(shown);
  const [missing, setMissing] = useState(false);
  if (shown && !loaded) setLoaded(true);
  useEffect(() => {  // the Floor Map app writes its page to /local/floor_map/ when it starts
    if (!loaded) return;
    let gone = false;
    fetch(page, { method: "HEAD", cache: "no-cache" }).then((r) => { if (!gone) setMissing(r.status === 404); }).catch(() => {});
    return () => { gone = true; };
  }, [loaded, page]);
  const map = useRef<HTMLIFrameElement>(null);
  useEffect(() => { document.body.classList.toggle("fm-on", shown); }, [shown]);
  useEffect(() => {  // point the map at the thing that's open
    if (shown && ui.openThingId) map.current?.contentWindow?.postMessage({ type: "floor-map:show-room", room: mapRoomOf(ui.openThingId) }, location.origin);
  }, [shown, ui.openThingId]);
  useEffect(() => {  // and open the place picked on the map
    const heard = ({ origin, data }: MessageEvent) => {
      if (origin !== location.origin || data?.type !== "floor-map:room" || !data.room) return;
      const place = register().things.find((t) => t.details?.map_room === data.room);
      if (place) openThing(place.id);
      else toast(`No place is linked to ${data.name || "that room"} yet. Open a room here and set its Room on the floor map.`);
    };
    addEventListener("message", heard);
    return () => removeEventListener("message", heard);
  }, []);
  if (!loaded) return null;
  if (missing) return (
    <div className={styles.map} hidden={!shown}>
      <Help>Install the Floor Map app to see your house here. It adds its map to Home Assistant when it starts.</Help>
    </div>
  );
  return (
    <div className={styles.map} hidden={!shown}>
      <iframe ref={map} title="Floor map" src={page} loading="lazy" allow="fullscreen" />
      <Help small>The map comes from the Floor Map app. Pick a room on it to open that place here.</Help>
    </div>
  );
}
