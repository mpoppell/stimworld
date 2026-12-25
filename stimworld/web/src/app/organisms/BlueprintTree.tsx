/* BlueprintTree (organism)
   For: the home's places and things, each opening up to show what's inside it and about it.
   Remember: a search opens the way down to what it finds. What's opened is in state/blueprint. */
import type { ReactNode } from "react";
import { Count } from "../atoms/Count";
import { Hint } from "../atoms/Hint";
import { IconButton } from "../atoms/IconButton";
import { Tag } from "../atoms/Tag";
import { TreeRow } from "../molecules/TreeRow";
import { isOpened, searchedTree, setOpened, thingIcon, treeKids } from "../state/blueprint";
import { shortDate, todayIso } from "../state/dates";
import { openDialog } from "../state/dialogs";
import { openThing } from "../state/sheet";
import { useStore } from "../state/store";
import { kindOf, tasksAt, THING_STATUS } from "../state/things";
import type { Thing } from "../state/types";
import styles from "./BlueprintTree.module.css";
import { ThingCard } from "./ThingCard";

/** The most telling of its details, in a line. */
function summary({ name, details: d = {} }: Thing): string {
  const ends = d.warranty_expiry ? String(d.warranty_expiry) : "";
  return [
    d.width && d.depth && `${d.width}×${d.depth}${d.height ? `×${d.height}` : ""} cm`, d.botanical_name !== name && d.botanical_name, d.placement,
    ends && `Warranty to ${shortDate(ends)}${ends < todayIso() ? " (ended)" : ""}`,
  ].filter(Boolean).join(" · ");
}

function OpenTasks({ thing }: { thing: Thing }) {
  const open = tasksAt(thing.id, true).filter((i) => i.status === "open"), own = tasksAt(thing.id).filter((i) => i.status === "open").length;
  if (!open.length) return null;
  const all = open.length;
  return <Count n={all} alert={open.some((i) => i.overdue)} label={`${all} open task${all === 1 ? "" : "s"}`}
    title={all === own ? `${all} open` : `${all} open: ${own} on ${thing.name} itself, ${all - own} inside it`} />;
}

export type BlueprintTreeProps = { readOnly?: boolean };  // readOnly: to look at, with nothing to connect or add

export function BlueprintTree({ readOnly }: BlueprintTreeProps) {
  useStore();
  const found = searchedTree();
  if (found && !found.size) return <Hint>Nothing matches.</Hint>;
  const row = (t: Thing, depth: number): ReactNode => {
    const open = found !== null || isOpened(t.id);
    return (
      <TreeRow key={t.id} name={t.name} kind={kindOf(t).name} {...thingIcon(t)} depth={depth} open={open} note={open ? undefined : summary(t)} quiet={t.status !== "owned"}
        onOpen={() => openThing(t.id)} onToggle={() => setOpened(t.id, !open)} inside={open ? treeKids(t.id, found).map((kid) => row(kid, depth + 1)) : undefined}
        end={<>
          {t.status !== "owned" && <Tag>{THING_STATUS[t.status]}</Tag>}
          <OpenTasks thing={t} />
          {!readOnly && <IconButton icon="add_link" label={`Connect ${t.name}`} onClick={() => openDialog("thing-connect", { thing: t })} />}
        </>}>
        {open && !found && <ThingCard thing={t} readOnly={readOnly} />}
      </TreeRow>
    );
  };
  return <ul className={styles.tree} role="tree" aria-label="Blueprint">{treeKids(null, found).map((t) => row(t, 0))}</ul>;
}
