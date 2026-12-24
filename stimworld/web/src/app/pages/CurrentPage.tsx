/* CurrentPage (page)
   For: showing the page the address asks for.
   Remember: a new page goes in PAGES here, and in TITLES in state/names. */
import type { ComponentType } from "react";
import { useStore } from "../state/store";
import type { Dict } from "../state/types";
import { Blueprint } from "./Blueprint";
import { Settings } from "./Settings";
import { Streams } from "./Streams";
import { Today } from "./Today";
import { Wall } from "./Wall";
import { Week } from "./Week";

export const PAGES: Dict<ComponentType> = { today: Today, week: Week, streams: Streams, blueprint: Blueprint, settings: Settings, display: Wall };

export function CurrentPage() {
  const { S, ui } = useStore();
  const Page = PAGES[ui.view] ?? Today;
  return S ? <Page key={ui.view} /> : null;
}
