import type { Examples } from "../../gallery/examples";
import { Tag } from "./Tag";

export default {
  Plain: <Tag>High</Tag>,
  "With a dot": <Tag context="home">Bin night</Tag>,
  "Link with a note": <Tag context="work" note="until 24 Dec" href="#/today">Leave</Tag>,
  Low: <Tag tone="low">8 days left</Tag>,
  Urgent: <Tag tone="urgent">3 days left</Tag>,
} satisfies Examples;
