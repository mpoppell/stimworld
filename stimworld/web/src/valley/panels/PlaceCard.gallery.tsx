import type { Examples } from "../../gallery/examples";
import { clinic, store } from "../../gallery/places";
import { PlaceCard } from "./PlaceCard";

export default {
  "With doses and a link": <div><PlaceCard place={clinic} /></div>,
  "With sizes to preview": <div><PlaceCard place={store} /></div>,
} satisfies Examples;
