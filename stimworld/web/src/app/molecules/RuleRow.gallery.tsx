import type { Examples } from "../../gallery/examples";
import { RuleRow } from "./RuleRow";

const nothing = () => {};
export default {
  On: <RuleRow name="Get it back" text="When something is lent, add “Get {thing} back from {person}”, due 2 weeks later." on onSwitch={nothing} onEdit={nothing} onDelete={nothing} />,
} satisfies Examples;
