/* ViewsMenu (organism)
   For: the button for a page's saved views (the Blueprint's or the tasks'), and the menu to use, save, change and delete them.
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
import { useStore } from "../state/store";
import { toast } from "../state/toast";
import type { ViewsModel } from "../state/views";
import styles from "./ViewsMenu.module.css";

export type ViewsMenuProps = { views: ViewsModel };  // whose views: the Blueprint's (state/blueprint-views) or the tasks' (state/task-views)

export function ViewsMenu({ views: model }: ViewsMenuProps) {
  useStore();
  const [at, setAt] = useState<DOMRect | null>(null), [name, setName] = useState("");
  const close = useCallback(() => setAt(null), []);
  const views = model.list(), current = model.current(), changed = current && model.changed(current);
  const then = (run: () => unknown) => () => { close(); run(); };
  const save = () => {
    if (!name.trim()) { toast("Give the view a name"); return; }
    close();
    setName("");
    void model.save(name.trim());
  };
  return (
    <>
      <Chip icon="bookmarks" title="Saved views" aria-haspopup="dialog" pressed={current && true} trail={<Icon name="keyboard_arrow_down" size={18} />}
        onClick={(e) => setAt(e.currentTarget.getBoundingClientRect())}>{current ? `${current.name}${changed ? " •" : ""}` : "Views"}</Chip>
      {at && (
        <Popover label="Saved views" at={at} onClose={close}>
          <PopoverPart title="Saved views">
            {!views.length && <Help small>{model.hint}</Help>}
            {views.length > 0 && (
              <ul className={styles.list}>
                {views.map((v) => (
                  <SavedRow key={v.id} name={v.name} note={model.note(v)} on={v === current} onUse={then(() => model.show(v))}
                    onRename={then(() => model.rename(v))} onDelete={then(() => model.remove(v))} />
                ))}
              </ul>
            )}
          </PopoverPart>
          {current && (
            <PopoverPart row>
              <Button kind="tonal" icon="check" disabled={!changed} onClick={then(() => model.update(current))}>Update {current.name}</Button>
              <Button kind="text" onClick={then(model.leave)}>Leave this view</Button>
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
