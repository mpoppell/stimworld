import type { Examples } from "../../gallery/examples";
import { Field } from "./Field";

export default {
  Normal: <Field label="Name"><input defaultValue="Paint the fence" /></Field>,
  Pending: <Field label="Name" pending><input defaultValue="Paint the gate" /></Field>,
} satisfies Examples;
