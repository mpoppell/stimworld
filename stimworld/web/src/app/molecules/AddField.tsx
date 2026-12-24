/* AddField (molecule)
   For: typing something and pressing Enter to add it to the list above.
   Remember: it empties itself once it's added, ready for the next. */
import { useState } from "react";
import { TextField } from "../atoms/TextField";

export function AddField({ label, onAdd }: { label: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState("");
  return (
    <TextField label={label} value={text} maxLength={300} onText={setText} onKeyDown={(e) => {
      if (e.key !== "Enter" || !text.trim()) return;
      onAdd(text.trim());
      setText("");
    }} />
  );
}
