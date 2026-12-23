import type { Examples } from "../../gallery/examples";
import { Tag } from "./Tag";

export default {
  Plain: <Tag>High</Tag>,
  "With a dot": <Tag context="home">Bin night</Tag>,
  "Link with a note": <Tag context="work" note="until 24 Dec" href="#/today">Leave</Tag>,
} satisfies Examples;
