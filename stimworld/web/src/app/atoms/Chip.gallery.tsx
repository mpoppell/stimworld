import type { Examples } from "../../gallery/examples";
import { Chip } from "./Chip";

export default {
  Off: <Chip pressed={false}>Waiting</Chip>,
  On: <Chip pressed>Waiting</Chip>,
  "A marker, on": <Chip pressed marker="focus">Focus</Chip>,
  "A stream, on": <Chip pressed dot="var(--sw-home)">House</Chip>,
  "Does something": <Chip icon="add">Add a rule</Chip>,
  Disabled: <Chip disabled>Waiting</Chip>,
} satisfies Examples;
