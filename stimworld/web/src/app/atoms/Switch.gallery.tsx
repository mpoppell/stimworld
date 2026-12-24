import type { Examples } from "../../gallery/examples";
import { Switch } from "./Switch";

export default { On: <Switch label="Task reminders" on onChange={() => {}} />, Off: <Switch label="Task reminders" on={false} onChange={() => {}} /> } satisfies Examples;
