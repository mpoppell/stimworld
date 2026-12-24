import { useState } from "react";
import type { Examples } from "../../gallery/examples";
import { Button } from "../atoms/Button";
import { Help } from "../atoms/Help";
import { Guide } from "./Guide";

function Opener() {
  const [at, setAt] = useState<number | null>(null);
  if (at === null) return <Button kind="tonal" onClick={() => setAt(0)}>Open it</Button>;
  return (
    <Guide title="Connect something" steps={["Copy it", "Paste it", "Check it"]} at={at} onBack={at ? () => setAt(at - 1) : undefined}
      next={{ text: at < 2 ? "Next" : "Done", run: () => setAt(at < 2 ? at + 1 : null) }} onClose={() => setAt(null)}><Help>What to do goes here.</Help></Guide>
  );
}

export default { Normal: <Opener /> } satisfies Examples;
