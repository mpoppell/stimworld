import type { Examples } from "../../gallery/examples";
import { SelectField } from "./SelectField";

const options = [["high", "High"], ["normal", "Normal"], ["low", "Low"]] as const;

export default {
  Normal: <SelectField label="Importance" value="normal" options={options} onPick={() => {}} />,
  Dense: <SelectField label="Importance" value="high" size="dense" options={options} onPick={() => {}} />,
} satisfies Examples;
