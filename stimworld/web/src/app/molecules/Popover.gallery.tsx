import { useState } from "react";
import { Button } from "../atoms/Button";
import type { Examples } from "../../gallery/examples";
import { Popover } from "./Popover";
import { PopoverPart } from "./PopoverPart";

function Try() {
  const [at, setAt] = useState<DOMRect | null>(null);
  return (
    <>
      <Button kind="outlined" onClick={(e) => setAt(e.currentTarget.getBoundingClientRect())}>Open it</Button>
      {at && (
        <Popover label="An example" at={at} onClose={() => setAt(null)}>
          <PopoverPart>Something about it.</PopoverPart>
          <PopoverPart row><Button kind="text" icon="visibility" onClick={() => setAt(null)}>Hide</Button></PopoverPart>
        </Popover>
      )}
    </>
  );
}
export default { "Press to open": <Try /> } satisfies Examples;
