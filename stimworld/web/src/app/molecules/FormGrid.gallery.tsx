import type { Examples } from "../../gallery/examples";
import { TextField } from "../atoms/TextField";
import { FormGrid } from "./FormGrid";

const fields = <><TextField label="Work starts" type="time" value="09:00" /><TextField label="Work ends" type="time" value="17:00" /></>;

export default { Normal: <FormGrid>{fields}</FormGrid>, Named: <FormGrid title="Working hours">{fields}</FormGrid> } satisfies Examples;
