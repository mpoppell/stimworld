/* Blueprint (page)
   For: the home's places and things, as a tree, a table or on the floor map.
   Remember: the map itself is drawn by App, which keeps it loaded. */
import { Button } from "../atoms/Button";
import { Chip } from "../atoms/Chip";
import { Hint } from "../atoms/Hint";
import { IconButton } from "../atoms/IconButton";
import { Segments } from "../atoms/Segments";
import { TextField } from "../atoms/TextField";
import { BlueprintTable } from "../organisms/BlueprintTable";
import { BlueprintTree } from "../organisms/BlueprintTree";
import { ViewsMenu } from "../organisms/ViewsMenu";
import { type BlueprintMode, blueprintMode, searchBlueprint, setBlueprintMode, showWishList } from "../state/blueprint";
import { full } from "../state/access";
import { blueprintViews } from "../state/blueprint-views";
import { openDialog } from "../state/dialogs";
import { useIsPhone } from "../state/screen";
import { useStore } from "../state/store";
import { register } from "../state/things";
import styles from "./Blueprint.module.css";

const MODES = [{ value: "tree", text: "Tree" }, { value: "table", text: "Table" }, { value: "map", text: "Map" }];

export function Blueprint() {
  const { ui } = useStore();
  const look = !full();  // an Assigned account only looks, at the tree of what its tasks touch
  const mode = blueprintMode(), empty = !register().things.length;
  const oneRow = useIsPhone() && mode === "table" && !look && !empty;  // a phone's table: these join the table's one row of tools
  const show = <Segments label="Show as" size={oneRow ? "small" : "normal"} choices={MODES} value={mode} onPick={(m) => setBlueprintMode(m as BlueprintMode)} />;
  const wish = <Chip pressed={Boolean(ui.bpWish)} title="Show things on the wish list" onClick={() => showWishList(!ui.bpWish)}>Wish list</Chip>;
  const rules = <Button kind="outlined" icon="bolt" onClick={() => openDialog("rules", {})}>Rules</Button>;
  return (
    <div className={`${styles.page} ${mode === "tree" ? styles.narrow : ""}`}>
      <div className={styles.head}>
        <div className={styles.find}><TextField label="Find a place or thing" type="search" value={ui.bpFilter ?? ""} onText={searchBlueprint} /></div>
        {!oneRow && <>
          {!look && show}
          {wish}
          {!look && <><ViewsMenu views={blueprintViews} />{rules}
            <Button kind="tonal" icon="add" onClick={() => openDialog("add-thing", {})}>Add</Button></>}
        </>}
      </div>
      {empty && mode !== "map" && <Hint>{look ? "None of your tasks are at a place or thing yet." : "Nothing in the Blueprint yet. Add your home, then its floors, rooms and the things in them."}</Hint>}
      {!empty && mode === "tree" && <BlueprintTree readOnly={look} />}
      {!empty && mode === "table" && <BlueprintTable lead={oneRow && <>
        {show}
        <IconButton kind="tonal" icon="add" label="Add a place or thing" onClick={() => openDialog("add-thing", {})} />
        {wish}<ViewsMenu views={blueprintViews} />{rules}
      </>} />}
    </div>
  );
}
