import type { Examples } from "../../gallery/examples";
import { Button } from "../atoms/Button";
import { IconButton } from "../atoms/IconButton";
import { Tag } from "../atoms/Tag";
import { PageHead } from "./PageHead";

const moves = <><IconButton icon="chevron_left" label="Before" /><IconButton icon="chevron_right" label="After" /></>;

export default {
  Normal: <PageHead title="This week" note="21 Dec to 27 Dec">{moves}</PageHead>,
  "With a way back": <PageHead title="Thursday 24 December" note={<Tag>Today</Tag>} back={<Button kind="text" icon="arrow_back">Week</Button>}>{moves}</PageHead>,
} satisfies Examples;
