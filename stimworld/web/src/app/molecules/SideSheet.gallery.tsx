import { useState } from "react";
import type { Examples } from "../../gallery/examples";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { SideSheet } from "./SideSheet";

function Opener() {
  const [open, setOpen] = useState(false), [full, setFull] = useState(false);
  return (
    <>
      <Button kind="tonal" onClick={() => setOpen(true)}>Open it</Button>
      {open && <SideSheet title="Task" of="1" full={full} onFull={setFull} onClose={() => setOpen(false)}><Help>What it's about goes here.</Help></SideSheet>}
    </>
  );
}

export default { Normal: <Opener /> } satisfies Examples;
