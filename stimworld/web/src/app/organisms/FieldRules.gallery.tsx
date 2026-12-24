import { useState } from "react";
import type { Examples } from "../../gallery/examples";
import { asanaPreview } from "../../gallery/asana";
import { Card } from "../molecules/Card";
import { FieldRules } from "./FieldRules";

function Example() {
  const [rules, setRules] = useState(asanaPreview.config.rules);
  return <Card id="example-rules" title="Your fields"><FieldRules rules={rules} fields={asanaPreview.fields} onChange={setRules} /></Card>;
}

export default { Normal: <Example />, "None yet": <FieldRules rules={[]} fields={asanaPreview.fields} onChange={() => {}} /> } satisfies Examples;
