import type { Examples } from "../../gallery/examples";
import { Choices } from "./Choices";

export default {
  Normal: <Choices label="Show tasks for" name="ctx" choices={[["home", "Home"], ["work", "Work"], ["both", "Both"]]} value="both" onPick={() => {}} />,
  Wide: <Choices size="wide" label="Tool" name="tool" choices={[["look", "Look"], ["move", "Move"], ["add", "Add"]]} value="look" onPick={() => {}} />,
} satisfies Examples;
