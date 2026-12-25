import type { Examples } from "../../gallery/examples";
import { health } from "../../gallery/sample";
import { HealthReminders } from "./HealthReminders";

export default {
  Normal: <HealthReminders settings={health.settings!} onSave={() => undefined} />,
} satisfies Examples;
