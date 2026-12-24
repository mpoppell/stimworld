import type { Examples } from "../../gallery/examples";
import { Button } from "../atoms/Button";
import { ButtonRow } from "./ButtonRow";

const buttons = <><Button kind="text">Back</Button><Button kind="filled">Connect</Button></>;

export default { Normal: <ButtonRow>{buttons}</ButtonRow>, "At the end": <ButtonRow end>{buttons}</ButtonRow> } satisfies Examples;
