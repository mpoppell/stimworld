/* Today (panel)
   For: the head of the side panel, with today's tasks or the colony's readings and places under it.
   Remember: the tasks are in TaskSections, and the colony in Colony. */
import * as THREE from "three";
import { changed, useValley } from "../world/changes";
import { ctx, setCtxNow, setSideTab, sideTab } from "../world/chosen";
import { DATA } from "../world/day";
import { LIVE } from "../world/live";
import { fly, HOME } from "../world/view";
import { Choices } from "../molecules/Choices";
import { Tabs } from "../molecules/Tabs";
import { Colony } from "./Colony";
import { TaskSections } from "./TaskSections";
import styles from "./Today.module.css";

const VIEWS: Record<string, Parameters<typeof fly>[0]> = {
  home: { target: new THREE.Vector3(-600, 0, 200), dist: 1700 }, work: { target: new THREE.Vector3(640, 0, 20), dist: 1700 }, both: HOME,
};

export function Today() {
  useValley();
  const mine = DATA.tasks.filter((t) => ctx === "both" || t.ctx === ctx), todo = mine.filter((t) => t.stage !== "built"), done = mine.length - todo.length;
  const critical = todo.filter((t) => t.importance === "critical").length, high = todo.filter((t) => t.importance === "high").length;
  const earned = LIVE?.today_points?.total || 0;
  const sum = [`${todo.length} to do`, critical && `${critical} critical`, high && `${high} high`, done && `${done} done`, earned && `${earned} ${earned === 1 ? "supply" : "supplies"} earned`];
  return (
    <>
      <div className={styles.head}>
        <h2>Today in the colony</h2>
        <p data-part="sum">{sum.filter(Boolean).join(", ")}</p>
        <Tabs label="Sidebar" tabs={[["tasks", "Tasks"], ["colony", "Colony"]]} value={sideTab} onPick={(tab) => { setSideTab(tab); changed(); }} />
      </div>
      {sideTab === "tasks" ? (
        <>
          <div className={styles.whose}>
            <Choices label="Show tasks for" name="ctx" choices={[["home", "Home"], ["work", "Work"], ["both", "Both"]]} value={ctx} onPick={(v) => { setCtxNow(v); fly(VIEWS[v]); changed(); }} />
          </div>
          <TaskSections />
        </>
      ) : <Colony />}
    </>
  );
}
