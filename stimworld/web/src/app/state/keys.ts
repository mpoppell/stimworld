/* keys (state)
   For: the keyboard shortcuts that work on every page. Settings lists them under More.
   Remember: while a window is open it handles its own keys, and while they're typing only Escape, Ctrl+K and Ctrl+S do anything. */
import { mondayOf } from "./dates";
import { clearPicks, picked } from "./selection";
import { tabs } from "./tabs";
import { act } from "./api";
import { closeDialog, openDialog } from "./dialogs";
import { saveNow } from "./edits";
import { focusQuick, focusSearch } from "./quick";
import { closeSheet } from "./sheet";
import { S, ui } from "./store";
import { isDark, setTheme } from "./theme";
import { sendEdits } from "./to-send";
import type { Dict } from "./types";
import { undo, undoable } from "./undo";

const CONTEXTS: Dict<string> = { h: "home", w: "work", b: "both", a: "auto" };

export function pressed(e: KeyboardEvent): void {
  const key = e.key.toLowerCase(), withCtrl = e.ctrlKey || e.metaKey, windowOpen = document.querySelector("dialog[open]") !== null;
  const target = e.target instanceof HTMLElement ? e.target : null, typing = target?.matches("input, textarea, select") ?? false;
  if (withCtrl && !e.altKey && key === "s" && ui.openId) {  // send and save the open task. Never the browser's Save page
    e.preventDefault();
    sendEdits(ui.openId);
    saveNow(ui.openId);
  } else if (withCtrl && key === "k" && (!windowOpen || ui.dialog?.name === "palette")) {
    e.preventDefault();
    if (windowOpen) closeDialog(); else openDialog("palette", {});
  } else if (windowOpen) return;
  else if (e.key === "Escape") {
    if (typing) target!.blur();
    else if (ui.openId || ui.openThingId) closeSheet();
    else if (picked().length) clearPicks();  // stop picking
    else if (ui.view === "display") location.hash = "#/today";
    else if (ui.view === "today" && ui.day) location.hash = `#/v/calendar/week/${mondayOf(ui.day)}`;  // a day other than today: back to its week
  } else if (typing || !S) return;
  else if (withCtrl && key === "z" && undoable()) { e.preventDefault(); undo(); }
  else if (withCtrl || e.altKey) return;
  else if (/^[1-9]$/.test(key) && tabs()[Number(key) - 1]) location.hash = `#/v/${tabs()[Number(key) - 1].id}`;  // 1 to 9: the tabs, in order
  else if (CONTEXTS[key]) act("POST", "api/context", { context: CONTEXTS[key] });
  else if (key === "n") { e.preventDefault(); focusQuick(); }
  else if (key === "/") { e.preventDefault(); focusSearch(); }
  else if (key === "p") act("POST", "api/timer/toggle");
  else if (key === "d") setTheme(isDark() ? "light" : "dark");
}
