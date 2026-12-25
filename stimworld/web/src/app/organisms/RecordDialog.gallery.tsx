import { useState } from "react";
import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { Button } from "../atoms/Button";
import { RecordDialog } from "./RecordDialog";

function Opener({ changing }: { changing?: boolean }) {
  const [open, setOpen] = useState(false), close = () => setOpen(false);
  return <><Button kind="tonal" onClick={() => setOpen(true)}>Open it</Button>
    {open && <RecordDialog record={changing ? health.records[0] : undefined} onSave={close} onDelete={changing ? close : undefined} onClose={close} />}</>;
}

export default { "A new one": <Opener />, "Changing one": <Opener changing /> } satisfies Examples;
