import { startTimer } from "../../app/state/timer";
import { dayPlan, planSummary } from "../../app/state/plan";
import { calendarCovers, dayAgenda as todaysAgenda, nextUp } from "../../app/state/agenda";
import { minutes as mins, now, shortDate, timeOfDay as hm, todayIso } from "../../app/state/dates";
import { label } from "../../app/state/names";
import { S, ui } from "../../app/state/store";
import { button, el, icon } from "../atoms/dom.js";
import { openPanel } from "./task-sheet.js";
import { openEventMeeting } from "./meeting.js";
import { openPlanner } from "./planner.js";


/* ----- Schedule: today's calendar events, in time order, with a line at now ----- */


/* Where an event opens: Google Calendar's page for it (to change it there), or Home Assistant's calendar. */
function eventHref(e) {
  if (!e.link) return {};
  return { href: e.link, target: e.link.startsWith("/") ? "_top" : "_blank", rel: "noopener", onclick: (ev) => ev.stopPropagation() };
}
function eventLinkButton(e) {
  if (!e.link || e.task) return null;
  const text = e.link_app === "Google Calendar" ? "Open in Google Calendar, to change it" : `Open in ${e.link_app}`;
  return el("a", { class: "icon-btn state", ...eventHref(e), title: text, "aria-label": `${text}: ${e.title}` }, icon("open_in_new"));
}

/* A day's events (the calendars are read for this week and next). Timed events crossing midnight
   are clipped to the day, marked began (started the day before) or continues (ends the next day). */



function scheduleSection(day = todayIso()) {
  const cals = Object.values(S.settings.calendars || {}).some((v) => v !== "off");
  const { allDay, list } = todaysAgenda(day);
  const isToday = day === todayIso();
  const p = dayPlan(day);
  const box = el("section", { id: "schedule", class: "schedule", "aria-label": "Schedule" },
    el("div", { class: "sched-head" }, el("h3", { class: "section-title" }, "Schedule"),
      p.free || p.planned ? el("span", { class: "sched-sum" }, planSummary(p)) : null,
      button("text", isToday ? "Plan the day" : "Plan this day", () => openPlanner(day), { icon: "schedule" })));
  if (allDay.length) {
    box.append(el("div", { class: "allday" }, el("span", { class: "muted" }, "All day"),
      allDay.map((e) => el(e.link ? "a" : "span", { class: `chip sm ev-${e.context}${e.link ? " state" : ""}`, ...eventHref(e),
        title: `${label(e.context)}${e.days > 1 ? `: ${shortDate(e.start)} to ${shortDate(e.end)}` : ""}${e.link ? `. Open in ${e.link_app}` : ""}` },
        el("span", { class: "dot" }), e.title, e.days > 1 ? el("small", {}, ` until ${shortDate(e.end)}`) : null))));
  }
  const t = now();
  const ul = el("ul", { class: "agenda" });
  let nowShown = false;
  const nowLine = () => el("li", { class: "now-line", "aria-label": `Now, ${hm(t)}` }, el("span", {}, hm(t)));
  // events already over fold into one line on today, until you ask for them
  const over = isToday ? list.filter((e) => !e.task && new Date(e.end) <= t) : [];
  const fold = over.length > 1 && !ui.showAll.earlier;
  if (over.length > 1) {
    ul.append(el("li", { class: "earlier" }, el("button", { type: "button", "aria-expanded": String(!fold),
      onclick: () => { ui.showAll.earlier = !ui.showAll.earlier; const box = document.getElementById("schedule"); if (box) box.replaceWith(scheduleSection()); } },
      icon(fold ? "expand_more" : "expand_less"), fold ? `${over.length} earlier` : "Hide earlier")));
  }
  for (const e of list) {
    if (fold && over.includes(e)) continue;
    const start = new Date(e.start);
    const end = new Date(e.end);
    if (isToday && !nowShown && start > t) { ul.append(nowLine()); nowShown = true; }
    const past = e.task && !e.planned ? false : end <= t;
    const current = (!e.task || e.planned) && start <= t && end > t;
    const length = Math.round((end - start) / 60000);
    const li = el("li", { class: `ev ev-${e.context}${past ? " past" : ""}${current ? " current" : ""}${e.task ? " task" : ""}`,
      tabindex: "0", onclick: e.task ? () => openPanel(e.task.id) : () => openEventMeeting(e) },
      el("span", { class: "when" }, el("b", {}, e.began ? "Before" : hm(start)), el("small", {}, e.task && !e.planned ? "due" : length ? mins(length) : "")),
      el("span", { class: "bar" }),
      el("span", { class: "what" },
        el("span", { class: "title" }, e.task ? icon("task_alt") : null, e.title),
        el("small", {}, [current ? `Now, until ${hm(end)}` : "", e.location && !/^microsoft teams meeting$/i.test(e.location) ? e.location : "",
          e.continues ? "continues tomorrow" : ""].filter(Boolean).join(" · "))),
      el("span", { class: "ev-acts" },
        e.join && !past ? el("a", { class: "btn tonal state join", href: e.join, target: "_blank", rel: "noopener",
          onclick: (ev) => ev.stopPropagation() }, icon("videocam"), "Join")
          : e.planned && current && S.timer.status === "idle" ? button("tonal", "Start", (ev) => { ev.stopPropagation(); startTimer("pomodoro", e.task.id); }, { icon: "play_arrow", cls: "join" })
            : null,
        eventLinkButton(e)));
    ul.append(li);
  }
  if (isToday && !nowShown && list.length) ul.append(nowLine());
  if (list.length) box.append(ul);
  else if (!calendarCovers(day) && cals) box.append(el("p", { class: "empty" }, "Calendars are read for this week and next only."));
  else box.append(el("p", { class: "empty" }, allDay.length ? `No meetings ${isToday ? "today" : "this day"}.` : `Nothing on your calendars ${isToday ? "today" : "this day"}.`));
  return box;
}

// keep the Schedule and the line at now current without redrawing the rest
setInterval(() => {
  if (!S || ui.dragging || !(ui.view === "today" || (ui.view === "week" && ui.weekDay === todayIso()))) return;
  const box = document.getElementById("schedule");
  const fresh = scheduleSection();
  if (box && fresh) box.replaceWith(fresh);
  const next = document.getElementById("next-up");
  if (next) next.textContent = nextUp();
}, 30000);

export { eventHref, scheduleSection };
