/* CurrentPage (page)
   For: showing the page the address asks for.
   Remember: a new page goes in PAGES here, and in TITLES in state/names. */
import { type ComponentType, useLayoutEffect } from "react";
import { drawOldPage } from "../../old/doors.js";
import { useStore } from "../state/store";
import type { Dict } from "../state/types";
import { Settings } from "./Settings";
import { Streams } from "./Streams";
import { Today } from "./Today";
import { Wall } from "./Wall";
import { Week } from "./Week";

export const PAGES: Dict<ComponentType> = { today: Today, week: Week, streams: Streams, settings: Settings, display: Wall };

/** A place for a page that hasn't moved to React yet. The old code draws in it, now and after every change. */
function OldPage({ view }: { view: string }) {
  useLayoutEffect(() => { drawOldPage(); }, []);
  return <div id="old-page" data-page={view} />;
}

export function CurrentPage() {
  const { S, ui } = useStore();
  const Page = PAGES[ui.view];
  if (!S) return null;
  return Page ? <Page key={ui.view} /> : <OldPage key={ui.view} view={ui.view} />;
}
