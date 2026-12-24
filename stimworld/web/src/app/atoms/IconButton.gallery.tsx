import type { Examples } from "../../gallery/examples";
import { IconButton } from "./IconButton";

export default {
  Plain: <IconButton icon="edit" label="Edit" />,
  Tonal: <IconButton icon="edit" label="Edit" kind="tonal" />,
  Small: <IconButton icon="edit" label="Edit" size={36} />,
  "Link, accent": <IconButton icon="edit" label="Edit" kind="accent" iconSize={20} href="#/today" />,
  Disabled: <IconButton icon="edit" label="Edit" disabled />,
} satisfies Examples;
