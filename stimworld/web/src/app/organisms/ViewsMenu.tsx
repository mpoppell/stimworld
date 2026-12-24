/* ViewsMenu (organism)
   For: the button for saved views of the Blueprint, and the menu to use, save, change and delete them.
   Remember: a dot after the name means what's on screen has changed since it was saved. */
import { useCallback, useState } from "react";
import { Button } from "../atoms/Button";
import { Chip } from "../atoms/Chip";
import { Help } from "../atoms/Help";
import { Icon } from "../atoms/Icon";
import { TextField } from "../atoms/TextField";
import { ButtonRow } from "../molecules/ButtonRow";
import { Popover } from "../molecules/Popover";
import { PopoverPart } from "../molecules/PopoverPart";
import { SavedRow } from "../molecules/SavedRow";
import { currentView, deleteView, leaveView, renameView, savedViews, saveView, showView, updateView, viewChanged } from "../state/blueprint-views";
import { useStore } from "../state/store";
import { toast } from "../state/toast";
import styles from "./ViewsMenu.module.css";

const MODES = { tree: "Tree", table: "Table", map: "Map" };

export function ViewsMenu() {
  useStore();
  const [at, setAt] = useState<DOMRect | null>(null), [name, setName] = useState("");
  const close = useCallback(() => setAt(null), []);
  const views = savedViews(), current = currentView(), changed = current && viewChanged(current);
  const then = (run: () => unknown) => () => { close(); run(); };
  const save = () => {
    if (!name.trim()) { toast("Give the view a name"); return; }
    close();
    setName("");
    saveView(name.trim());
  };
  return (
    <>
      <Chip icon="bookmarks" title="Saved views" aria-haspopup="dialog" pressed={current && true} trail={<Icon name="keyboard_arrow_down" size={18} />}
        onClick={(e) => setAt(e.currentTarget.getBoundingClientRect())}>{current ? `${current.name}${changed ? " •" : ""}` : "Views"}</Chip>
      {at && (
        <Popover label="Saved views" at={at} onClose={close}>
          <PopoverPart title="Saved views">
            {!views.length && <Help small>Set up the Blueprint the way you like (tree, table or map, filters, sort, grouping, columns), then save it here.</Help>}
            {views.length > 0 && (
              <ul className={styles.list}>
                {views.map((v) => (
                  <SavedRow key={v.id} name={v.name} note={MODES[v.setup?.mode ?? "tree"]} on={v === current} onUse={then(() => showView(v))}
                    onRename={then(() => renameView(v))} onDelete={then(() => deleteView(v))} />
                ))}
              </ul>
            )}
          </PopoverPart>
          {current && (
            <PopoverPart row>
              <Button kind="tonal" icon="check" disabled={!changed} onClick={then(() => updateView(current))}>Update {current.name}</Button>
              <Button kind="text" onClick={then(leaveView)}>Leave this view</Button>
            </PopoverPart>
          )}
          <PopoverPart title="Save what you see now">
            <TextField label="New view name" maxLength={60} value={name} onText={setName} onKeyDown={(e) => { if (e.key === "Enter") save(); }} />
            <ButtonRow><Button kind="tonal" icon="bookmark" onClick={save}>Save view</Button></ButtonRow>
          </PopoverPart>
        </Popover>
      )}
    </>
  );
}
