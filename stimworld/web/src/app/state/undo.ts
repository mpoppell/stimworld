/* undo (state)
   For: taking back the last change, for as long as the server still can.
   Remember: the server says when the chance runs out, and undoable() stops offering it then. */
import { act } from "./api";
import { now } from "./dates";
import { S } from "./store";

export function undoable(): { label: string } | null {
  return S?.undo && new Date(S.undo.expires_at) > now() ? S.undo : null;
}
export function undo(): Promise<unknown> { return act("POST", "api/undo"); }
