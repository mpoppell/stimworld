import type { Examples } from "../../gallery/examples";
import { PanelSelect } from "./PanelSelect";

const choices = [{ value: "cabin", text: "Timber cabin" }, { value: "tower", text: "Tower" }];
export default {
  Menu: <PanelSelect choices={choices} value="cabin" onPick={() => {}} />,
  Card: <PanelSelect kind="card" choices={choices} value="cabin" onPick={() => {}} />,
  Wide: <PanelSelect kind="wide" choices={choices} value="tower" onPick={() => {}} />,
} satisfies Examples;
