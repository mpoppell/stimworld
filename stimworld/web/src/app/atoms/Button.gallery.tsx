import type { Examples } from "../../gallery/examples";
import { Button } from "./Button";

export default {
  Filled: <Button kind="filled">Save</Button>,
  Tonal: <Button kind="tonal">Save</Button>,
  Outlined: <Button kind="outlined">Save</Button>,
  Text: <Button kind="text">Save</Button>,
  Danger: <Button kind="danger">Delete</Button>,
  "With an icon": <Button kind="filled" icon="edit">Edit</Button>,
  Disabled: <Button kind="filled" disabled>Save</Button>,
  "On a coloured card": <Button kind="onColour">Hide</Button>,
  Small: <Button kind="tonal" size="small" icon="edit">Join</Button>,
  Large: <Button kind="filled" size="large">Pause</Button>,
  Link: <Button kind="tonal" href="#/today">Today</Button>,
  "Disabled text": <Button kind="text" disabled>Save</Button>,
} satisfies Examples;
