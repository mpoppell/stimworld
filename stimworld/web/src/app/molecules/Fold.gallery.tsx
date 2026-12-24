import type { Examples } from "../../gallery/examples";
import { Fold } from "./Fold";

export default {
  Shut: <Fold title="More details" hint="reminder Fri 9:30 AM, link" open={false} onToggle={() => {}}>Inside</Fold>,
  Open: <Fold title="More details" open onToggle={() => {}}>What was folded away.</Fold>,
} satisfies Examples;
