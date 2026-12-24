import type { Examples } from "../../gallery/examples";
import { Screen } from "../../gallery/Screen";
import { CameraTools } from "./CameraTools";

export default {
  Normal: <Screen tall={70}><CameraTools /></Screen>,
} satisfies Examples;
