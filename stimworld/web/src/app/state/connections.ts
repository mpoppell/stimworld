/* connections (state)
   For: how each app Stimworld works with is doing, in words, for Settings' Connections card.
   Remember: it only describes them. What each button does is in organisms/ConnectionsCard. */
import { haOptions, phoneName } from "./settings";
import { S } from "./store";

/** "half" is connected with nothing coming in yet. */
export type Standing = "ok" | "bad" | "half" | "off";
export type AppName = "phone" | "lists" | "gmail" | "asana" | "outlook";
export type AppConnection = { id: AppName; icon: string; name: string; standing: Standing; text: string };

export const gmailStatus = () => S.email_status?.gmail ?? {};

export function connections(): AppConnection[] {
  const targets: string[] = S.settings.notify_targets, phones = haOptions().notify, lists = Object.entries(S.todo_status ?? {}), g = gmailStatus(), a = S.asana_status ?? {};
  const names = (list: string[]) => list.map(phoneName).join(", ");
  const broken = (st: { configured?: boolean; ok?: boolean }): Standing => (!st.configured ? "off" : st.ok === false ? "bad" : "ok");
  return [
    { id: "phone", icon: "phone", name: "Phone notifications", standing: targets.length ? "ok" : "off",
      text: targets.length ? `Sending to ${names(targets)}` : phones.length ? `Found ${names(phones)}` : "No phone found yet" },
    { id: "lists", icon: "checklist", name: "Home Assistant to-do lists", standing: !lists.length ? "off" : lists.every(([, st]) => st.ok) ? "ok" : "bad",
      text: lists.map(([name, st]) => `${name}${st.ok ? "" : `: ${st.error}`}`).join(", ") || "No stream linked to a list" },
    { id: "gmail", icon: "mail", name: "Gmail", standing: broken(g),
      text: !g.configured ? "Star an email and it becomes a task" : g.ok === false ? g.error : `Connected as ${g.account || "you"}, ${g.starred || 0} starred` },
    { id: "asana", icon: "task_alt", name: "Asana", standing: broken(a) === "ok" && !a.enabled ? "half" : broken(a),
      text: !a.configured ? "Your most important Asana tasks, here" : a.ok === false ? a.error : !a.enabled ? "Connected, nothing brought in yet"
        : `${S.items.filter((i) => i.source === "asana" && i.status === "open").length} tasks in, of ${a.cached || 0} open` },
    { id: "outlook", icon: "mail", name: "Outlook", standing: "off", text: "Needs your work IT: see the options" },
  ];
}
