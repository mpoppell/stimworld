/* SelectField (atom)
   For: choosing one of a few things from a list that drops down.
   Remember: for two or three choices, Segments shows them all at once. When onPick returns a promise, the new choice shows until it's done.
   A value that isn't among the options is added to them, so what's set now always shows. */
import { type ComponentProps, type ReactNode } from "react";
import { useSoon } from "../state/soon";
import { Field, type FieldProps } from "./Field";
import { Icon } from "./Icon";

export type SelectFieldProps = Omit<ComponentProps<"select">, "size" | "value" | "onChange"> & Pick<FieldProps, "size" | "pending"> & {
  label: ReactNode;
  value: string | number;
  options: readonly (readonly [value: string | number, text: string])[];
  onPick: (value: string) => unknown;
};

export function SelectField({ label, value, options, onPick, size, pending, ...rest }: SelectFieldProps) {
  const [shown, soon] = useSoon(String(value));
  const all = options.some(([v]) => String(v) === shown) ? options : [...options, [shown, shown] as const];
  return (
    <Field label={label} size={size} pending={pending}>
      <select {...rest} value={shown} onChange={(e) => soon(e.target.value, onPick(e.target.value))}>{all.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select>
      <Icon name="expand_more" />
    </Field>
  );
}
