import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { NightDialog } from "./NightDialog";

const night = health.sleep.nights[health.sleep.nights.length - 1];
const nothing = () => undefined;

export default {
  Normal: <NightDialog night={night} onSave={nothing} onRemove={nothing} onClose={nothing} />,
} satisfies Examples;
