/* Notices (panel)
   For: a small, friendly icon over each building with notifications waiting; pressing it opens them all to answer or clear.
   Remember: a dose is answered like the reminder on your phone (Taken, Snooze). Clear only tidies the valley. noticeSpot moves both with the view. */
import { useEffect, useState } from "react";
import { useValley } from "../world/changes";
import { changed } from "../world/changes";
import { clearNotice, clearNoticesAt, NOTICE_PLACE, noticePlaces, noticesAt } from "../world/notices";
import { select } from "../world/select";
import { Panel } from "../atoms/Panel";
import { PanelButton } from "../atoms/PanelButton";
import { Actions } from "../molecules/Actions";
import styles from "./Notices.module.css";
import { setBadge, setNoticeBox } from "./noticeSpot";
import { snoozeDose, takeDose } from "./wellbeing";

/** A round little face with rosy cheeks: it looks up at you when something's waiting. */
function Face() {
  return (
    <svg className={styles.face} viewBox="0 0 40 40" aria-hidden="true">
      <ellipse cx="14" cy="18" rx="2.6" ry="3.2" />
      <ellipse cx="26" cy="18" rx="2.6" ry="3.2" />
      <circle className={styles.shine} cx="15" cy="16.6" r="0.9" />
      <circle className={styles.shine} cx="27" cy="16.6" r="0.9" />
      <circle className={styles.cheek} cx="9.5" cy="24" r="3" />
      <circle className={styles.cheek} cx="30.5" cy="24" r="3" />
      <path className={styles.smile} d="M16.5 24.5q3.5 3.4 7 0" />
    </svg>
  );
}

export function Notices({ start }: { /** Opens on one building's list, for the gallery. */ start?: string }) {
  useValley();
  const [open, setOpen] = useState<string | null>(start ?? null), here = noticePlaces();
  const list = open ? noticesAt(open) : [];
  useEffect(() => { if (open && !list.length) setOpen(null); }, [open, list.length]); // everything answered: it closes
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(null); } };
    addEventListener("keydown", key, true); return () => removeEventListener("keydown", key, true);
  }, [open]);
  const clear = (id: string) => { clearNotice(id); changed(); };
  return (
    <>
      {here.map((place) => { const n = noticesAt(place).length, name = NOTICE_PLACE[place] || place;
        return (
          <button key={place} ref={setBadge(place)} type="button" className={styles.badge} data-notices={place} data-place={place}
            aria-label={`${name}: ${n} notification${n === 1 ? "" : "s"}`} aria-expanded={open === place} onClick={() => setOpen(open === place ? null : place)}>
            <Face /><span className={styles.count} aria-hidden="true">{n}</span>
          </button>
        ); })}
      {open && list.length > 0 && (
        <Panel ref={setNoticeBox(open)} id="notices" className={styles.box} role="dialog" aria-label={`${NOTICE_PLACE[open] || open} notifications`}>
          <ul>
            {list.map((x) => (
              <li key={x.id}>
                <b>{x.title}</b>
                {x.detail && <small>{x.detail}</small>}
                <Actions kind="joined">
                  {x.dose && <PanelButton kind="main" size="small" onClick={() => takeDose(x.dose!.tracker)}>Taken</PanelButton>}
                  {x.dose?.reminder && <PanelButton size="small" title="Snooze 15 minutes" onClick={() => snoozeDose(x.dose!)}>Snooze</PanelButton>}
                  <PanelButton size="small" onClick={() => clear(x.id)}>Clear</PanelButton>
                </Actions>
              </li>
            ))}
          </ul>
          <Actions kind="joined">
            <PanelButton size="small" onClick={() => { clearNoticesAt(open); changed(); }}>Clear all</PanelButton>
            <PanelButton size="small" onClick={() => { const p = open; setOpen(null); select(p); }}>{`Open the ${(NOTICE_PLACE[open] || open).toLowerCase()}`}</PanelButton>
          </Actions>
        </Panel>
      )}
    </>
  );
}
