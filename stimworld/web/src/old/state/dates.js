import { S, skew } from "./store.js";


function now() { return new Date(Date.now() + skew); }
function todayIso() { return S ? S.today : new Date().toISOString().slice(0, 10); }
function addDays(iso, n) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
}
function dayName(iso) {
  if (!iso) return "";
  const t = todayIso();
  if (iso === t) return "Today";
  if (iso === addDays(t, 1)) return "Tomorrow";
  if (iso === addDays(t, -1)) return "Yesterday";
  const d = new Date(`${iso}T12:00:00`);
  const within = Math.abs((d - new Date(`${t}T12:00:00`)) / 864e5) < 6;
  return d.toLocaleDateString(undefined, within ? { weekday: "long" } : { weekday: "short", day: "numeric", month: "short" });
}
function clock(seconds) {
  seconds = Math.max(0, Math.round(seconds));
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}` : `${m}:${String(s).padStart(2, "0")}`;
}
function duration(seconds) {
  if (!seconds || seconds < 60) return "";
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ""}`.trim();
}

export { addDays, clock, dayName, duration, now, todayIso };
