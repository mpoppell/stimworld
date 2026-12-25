import type { Examples } from "../../gallery/examples";
import { OutlineRow } from "./OutlineRow";

const nothing = () => {};
const inside = <ul><OutlineRow icon="radio_button_unchecked" title="Order the paint" note="shown above" onOpen={nothing} /></ul>;

export default {
  Closed: <ul><OutlineRow icon="inventory_2" title="Kitchen" note="2 inside" onOpen={nothing} onToggle={nothing} /></ul>,
  "One level at a time (phone)": <ul><OutlineRow icon="inventory_2" title="Kitchen" note="2 inside" step onOpen={nothing} onToggle={nothing} /></ul>,
  Open: <ul><OutlineRow icon="inventory_2" title="Kitchen" note="1 inside" open onOpen={nothing} onToggle={nothing}>{inside}</OutlineRow></ul>,
} satisfies Examples;
