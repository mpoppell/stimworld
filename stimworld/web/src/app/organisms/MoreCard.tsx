/* MoreCard (organism)
   For: the last card in Settings: syncing now, archived tasks, what's happened lately, the version and the keys.
   Remember: a key that's added or changed in state/keys should be named here too. */
import { type ReactNode, useState } from "react";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Hint } from "../atoms/Hint";
import { SectionTitle } from "../atoms/SectionTitle";
import { ButtonRow } from "../molecules/ButtonRow";
import { useAnswers } from "../state/answers";
import { act } from "../state/api";
import { label } from "../state/names";
import { useStore } from "../state/store";
import type { Dict, Item } from "../state/types";
import styles from "./MoreCard.module.css";
import { SettingsCard } from "./SettingsCard";

const HAPPENED: Dict<string> = {
  created: "Added", changed: "Changed", completed: "Completed", restored: "Restored", archived: "Archived", deleted: "Deleted", undone: "Undid", markers: "Marked",
  moved: "Reordered", baseline: "Found on a list", appeared: "New on a list", left: "Left its list", back: "Back on its list", linked: "Linked to its list",
  source_changed: "Changed in Home Assistant", reminded: "Reminded", context: "Switched context", settings_changed: "Changed settings",
  stream_created: "Added a stream", stream_changed: "Changed a stream", replanned: "Changed its day", valley_built: "Built in the valley",
};
type Happening = { at: string; kind: string; title?: string; data: Dict<string> };

export function MoreCard() {
  const { S } = useStore();
  const [list, setList] = useState<"archive" | "activity" | null>(null);
  return (
    <SettingsCard name="more" title="More" summary={`Stimworld ${S.version}`}>
      <ButtonRow>
        <Button kind="tonal" icon="sync" onClick={() => act("POST", "api/sync", undefined, "Synced with Home Assistant")}>Sync to-do lists now</Button>
        <Button kind="outlined" icon="archive" onClick={() => setList("archive")}>Archived tasks</Button>
        <Button kind="outlined" icon="history" onClick={() => setList("activity")}>Recent activity</Button>
      </ButtonRow>
      {list === "archive" && <Archive />}
      {list === "activity" && <Activity />}
      <Help>Stimworld {S.version}. Keys: 1 Today, 2 Week, 3 Streams, 4 Settings, 5 Blueprint, N add, / search, H W B switch (A auto), P pomodoro, D dark or light, Ctrl+Z undo, Ctrl+S sync a task, Esc close.</Help>
    </SettingsCard>
  );
}

const Listing = ({ title, children }: { title: string; children: ReactNode }) => <div><SectionTitle inCard>{title}</SectionTitle><ul className={styles.list}>{children}</ul></div>;

function Archive() {
  const { S } = useStore();
  const [answers] = useAnswers<Item[]>(["api/archive"], S.change);
  if (!answers) return null;
  if (!answers[0].length) return <Hint>Nothing archived.</Hint>;
  return (
    <Listing title="Archived tasks">
      {answers[0].map((i) => <li key={i.id}><span>{i.title}</span><Button kind="text" size="small" onClick={() => act("POST", `api/items/${i.id}/reopen`, undefined, `Restored ${i.title}`)}>Restore</Button></li>)}
    </Listing>
  );
}

function Activity() {
  const { S } = useStore();
  const [answers] = useAnswers<Happening[]>(["api/activity"], S.change);
  if (!answers) return null;
  return (
    <Listing title="Recent activity">
      {answers[0].map((a, n) => {
        const about = a.title || (a.kind === "context" ? label(a.data.choice) : "");
        return <li key={n}><time>{new Date(a.at).toLocaleString([], { weekday: "short", hour: "numeric", minute: "2-digit" })}</time><span>{HAPPENED[a.kind] ?? a.kind}{about && `: ${about}`}</span></li>;
      })}
    </Listing>
  );
}
