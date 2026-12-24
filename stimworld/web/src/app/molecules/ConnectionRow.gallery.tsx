import type { Examples } from "../../gallery/examples";
import { ConnectionRow } from "./ConnectionRow";

const nothing = () => {};

export default {
  Normal: <ul><ConnectionRow icon="event" title="Tea with Sam" note="Leads to, Friday" onOpen={nothing} onRemove={nothing} /></ul>,
  "Done, and from Asana": <ul><ConnectionRow icon="radio_button_unchecked" title="Order the paint" done tag={{ text: "Asana", title: "Also connected in Asana" }} onOpen={nothing} onRemove={nothing} /></ul>,
  "Nowhere to go": <ul><ConnectionRow icon="inventory_2" title="Kitchen" /></ul>,
} satisfies Examples;
