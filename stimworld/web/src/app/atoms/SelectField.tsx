/* SelectField (atom)
   For: choosing one of a few things from a list that drops down.
   Remember: for two or three choices, Segments shows them all at once. */
import { type ComponentProps, type ReactNode } from "react";
import { Field, type FieldProps } from "./Field";
import { Icon } from "./Icon";

export type SelectFieldProps = Omit<ComponentProps<"select">, "size" | "value" | "onChange"> & Pick<FieldProps, "size" | "pending"> & {
  label: ReactNode;
  value: string | number;
  options: readonly (readonly [value: string | number, text: string])[];
  onPick: (value: string) => void;
};

export function SelectField({ label, value, options, onPick, size, pending, ...rest }: SelectFieldProps) {
  return (
    <Field label={label} size={size} pending={pending}>
      <select {...rest} value={value} onChange={(e) => onPick(e.target.value)}>{options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select>
      <Icon name="expand_more" />
    </Field>
  );
}
