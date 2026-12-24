import { useState } from "react";
import type { Examples } from "../../gallery/examples";
import { Button } from "../atoms/Button";
import { Dialog, type DialogProps } from "./Dialog";

function Opener(props: Partial<DialogProps>) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button kind="tonal" onClick={() => setOpen(true)}>Open it</Button>
      {open && <Dialog title="Connect these tasks" {...props} onClose={() => setOpen(false)}><p>What it's about goes here.</p></Dialog>}
    </>
  );
}

export default {
  Normal: <Opener foot={<Button kind="filled">Done</Button>} />,
  Small: <Opener size="small" title="When?" subtitle="Paint the fence" />,
  Wide: <Opener size="wide" phone="full" />,
} satisfies Examples;
