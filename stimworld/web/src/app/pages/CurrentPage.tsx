/* CurrentPage (page)
   For: showing the page the address asks for.
   Remember: a new page goes in PAGES here, and in TITLES in state/names. An account's level can send it elsewhere (state/access). */
import type { ComponentType } from "react";
import { level, pageFor } from "../state/access";
import { useStore } from "../state/store";
import type { Dict } from "../state/types";
import { Blueprint } from "./Blueprint";
import { Health } from "./Health";
import { List } from "./List";
import { NoAccess } from "./NoAccess";
import { Settings } from "./Settings";
import { Streams } from "./Streams";
import { Today } from "./Today";
import { Wall } from "./Wall";
import { Week } from "./Week";

export const PAGES: Dict<ComponentType> = { today: Today, week: Week, streams: Streams, list: List, blueprint: Blueprint, health: Health, settings: Settings, display: Wall };

export function CurrentPage() {
  const { S, ui } = useStore();
  if (S && level() === "nothing") return <NoAccess />;
  const view = pageFor(ui.view), Page = PAGES[view] ?? Today;
  return S ? <Page key={view} /> : null;
}
