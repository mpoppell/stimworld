import type { Examples } from "../../gallery/examples";
import { tasks } from "../../gallery/sample";
import { StreamPicker } from "./StreamPicker";

export default { Normal: <StreamPicker item={tasks[0]} /> } satisfies Examples;
