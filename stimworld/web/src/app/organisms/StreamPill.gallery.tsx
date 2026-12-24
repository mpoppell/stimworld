import type { Examples } from "../../gallery/examples";
import { streams } from "../../gallery/sample";
import { StreamPill } from "./StreamPill";

export default { "In step with a list": <StreamPill stream={streams[0]} />, Plain: <StreamPill stream={streams[1]} /> } satisfies Examples;
