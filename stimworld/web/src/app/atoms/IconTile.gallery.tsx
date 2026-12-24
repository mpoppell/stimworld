import type { Examples } from "../../gallery/examples";
import { IconTile } from "./IconTile";

export default {
  Tones: <><IconTile icon="home" tone="primary" /><IconTile icon="meeting_room" tone="secondary" /><IconTile icon="potted_plant" tone="tertiary" /><IconTile icon="inventory_2" /></>,
  Small: <IconTile icon="inventory_2" size="small" />,
} satisfies Examples;
