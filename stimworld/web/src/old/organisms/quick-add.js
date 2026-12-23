import { act, api } from "../../app/state/api";
import { dayName, todayIso } from "../../app/state/dates";
import { S, ui } from "../../app/state/store";
import { toast } from "../../app/state/toast";
import { $, smallChip } from "../atoms/dom.js";


function focusQuick() {
  if (ui.view !== "today" && ui.view !== "streams" && ui.view !== "week") location.hash = "#/today";
  document.body.classList.add("quick-open");  // on a phone, the add box only shows when asked for
  document.body.classList.remove("bar-hidden");
  setTimeout(() => { window.scrollTo({ top: 0 }); $("#quick-input").focus(); }, 0);
}

/* ================= quick add ================= */

let previewTimer = null;
function quickContext() {
  return S.context.context === "both" ? ui.quickCtx : S.context.context;
}
function previewQuick() {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(async () => {
    const text = $("#quick-input").value;
    const box = $("#quick-preview");
    if (!text.trim()) { box.replaceChildren(); return; }
    try {
      const p = await api("POST", "api/quick-add/preview", { text, context: quickContext() });
      const bits = [];
      const keys = p.streams.length ? p.streams : [S.settings.default_stream[quickContext()]];
      for (const key of keys) {
        const s = S.streams.find((x) => x.key === key);
        if (s) bits.push(smallChip(s.name, s.color));
      }
      if (p.importance && p.importance !== "normal") bits.push(smallChip(p.importance === "critical" ? "Critical" : p.importance === "high" ? "High" : "Low"));
      if (p.planned_day) bits.push(smallChip(dayName(p.planned_day)));
      if (p.parent) bits.push(smallChip(p.parent.new ? `Subtask of a new task, ${p.parent.title}` : `Subtask of ${p.parent.title}`));
      box.replaceChildren(...bits);
    } catch { /* the preview is a nicety */ }
  }, 150);
}

async function submitQuick(e) {
  e.preventDefault();
  const input = $("#quick-input");
  const text = input.value.trim();
  if (!text) return;
  const extra = ui.view === "today" && !/\b(today|tomorrow|tmrw?|mon|tue|wed|thu|fri|sat|sun)\w*\s*$/i.test(text) ? { planned_day: todayIso() } : {};
  try {
    const data = await act("POST", "api/quick-add", { text, context: quickContext(), ...extra });
    input.value = "";
    $("#quick-preview").replaceChildren();
    toast(`Added ${data.item.title}`);
  } catch { /* the snackbar says why */ }
}

/* Add a task to a stream: its name goes in the box, ready for the title. */
function addInStream(s) {
  const input = $("#quick-input");
  const tag = `#${s.key}`;
  if (!input.value.includes(tag)) input.value = `${input.value.trim()} ${tag} `.trimStart();
  focusQuick();
  previewQuick();
}

export { addInStream, focusQuick, previewQuick, quickContext, submitQuick };
