import { useState } from "react";
import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { Button } from "../atoms/Button";
import { RefillDialog } from "./RefillDialog";

function Opener() {
  const [open, setOpen] = useState(false), close = () => setOpen(false);
  return <><Button kind="tonal" onClick={() => setOpen(true)}>Open it</Button>{open && <RefillDialog medicine={health.medicines[0]} onSave={close} onClose={close} />}</>;
}

export default { Normal: <Opener /> } satisfies Examples;
