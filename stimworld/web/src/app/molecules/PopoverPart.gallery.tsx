import type { Examples } from "../../gallery/examples";
import { Button } from "../atoms/Button";
import { PopoverPart } from "./PopoverPart";

export default {
  "Two of them": <div><PopoverPart title="Saved views">Nothing saved yet.</PopoverPart><PopoverPart row><Button kind="text">Save</Button><Button kind="text">Leave</Button></PopoverPart></div>,
} satisfies Examples;
