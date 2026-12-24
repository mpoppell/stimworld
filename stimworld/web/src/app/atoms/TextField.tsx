/* TextField (atom)
   For: typing something: a line, a number, a date, or with `rows` a longer note.
   Remember: use onText to hear every letter, or onDone to hear once, when they leave the field, press Enter or pick a date.
   What's typed stays as typed until then, even if `value` changes meanwhile. */
import { type ComponentProps, type ReactNode, type Ref } from "react";
import { isWholeDate, useTyped } from "../state/typed";
import { Field, type FieldProps } from "./Field";

export type TextFieldProps = Omit<ComponentProps<"input">, "size" | "value" | "onChange" | "ref"> & Pick<FieldProps, "size" | "pending"> & {
  label: ReactNode;
  value: string;
  onText?: (text: string) => void;
  onDone?: (text: string) => unknown;
  /** More than one line, this many tall. */
  rows?: number;
  ref?: Ref<HTMLInputElement & HTMLTextAreaElement>;
};

export function TextField({ label, value, onText, onDone, rows, size, pending, onBlur, onKeyDown, ...rest }: TextFieldProps) {
  const { shown, type, pick, done } = useTyped(value, onDone);
  const shared = {
    ...rest as object,
    value: shown,
    onChange: (e: { target: { value: string } }) => { (rest.type === "date" && isWholeDate(e.target.value) ? pick : type)(e.target.value); onText?.(e.target.value); },
    onBlur: (e: any) => { done(); onBlur?.(e); },
    onKeyDown: (e: any) => { if (e.key === "Enter" && !rows) done(); onKeyDown?.(e); },
  };
  return <Field label={label} size={size} pending={pending}>{rows ? <textarea rows={rows} {...shared} /> : <input {...shared} />}</Field>;
}
