import type { Examples } from "../../gallery/examples";
import { blueprintViews } from "../state/blueprint-views";
import { taskViews } from "../state/task-views";
import { ViewsMenu } from "./ViewsMenu";

export default { "The Blueprint's": <ViewsMenu views={blueprintViews} />, "The tasks'": <ViewsMenu views={taskViews} /> } satisfies Examples;
