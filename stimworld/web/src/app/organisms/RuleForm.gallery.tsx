import { useState } from "react";
import type { Examples } from "../../gallery/examples";
import { RULE_STARTS } from "../state/rules";
import { RuleForm } from "./RuleForm";

function Try() {
  const [rule, setRule] = useState(RULE_STARTS[0].rule);
  return <div style={{ display: "grid", gap: 16 }}><RuleForm rule={rule} onChange={setRule} /></div>;
}
export default { "A warranty reminder": <Try /> } satisfies Examples;
