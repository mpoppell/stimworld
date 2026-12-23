import type { Examples } from "../../gallery/examples";
import { PageLink } from "./PageLink";

export default {
  Normal: <PageLink icon="view_week" name="Week" href="#/week" />, "The open page": <PageLink icon="today" name="Today" href="#/today" current />,
} satisfies Examples;
