import type { Examples } from "../../gallery/examples";
import { IconButton } from "./IconButton";

export default {
  Plain: <IconButton icon="edit" label="Edit" />,
  Tonal: <IconButton icon="edit" label="Edit" tonal />,
  Disabled: <IconButton icon="edit" label="Edit" disabled />,
} satisfies Examples;
