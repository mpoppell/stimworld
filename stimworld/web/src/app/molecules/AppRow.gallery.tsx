import type { Examples } from "../../gallery/examples";
import { Button } from "../atoms/Button";
import { AppRow } from "./AppRow";

export default {
  Connected: <ul><AppRow app={{ icon: "mail", name: "Gmail", standing: "ok", text: "Connected as Sam, 3 starred" }}><Button kind="text">Settings</Button></AppRow></ul>,
  Trouble: <ul><AppRow app={{ icon: "mail", name: "Gmail", standing: "bad", text: "The script didn't answer" }}><Button kind="tonal">Fix</Button></AppRow></ul>,
} satisfies Examples;
