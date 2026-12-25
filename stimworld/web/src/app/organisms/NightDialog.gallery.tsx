import { useState } from "react";
import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { Button } from "../atoms/Button";
import { NightDialog } from "./NightDialog";

const night = health.sleep.nights[health.sleep.nights.length - 1];

function Opener() {
  const [open, setOpen] = useState(false), close = () => setOpen(false);
  return <><Button kind="tonal" onClick={() => setOpen(true)}>Open it</Button>{open && <NightDialog night={night} onSave={close} onRemove={close} onClose={close} />}</>;
}

export default { Normal: <Opener /> } satisfies Examples;
