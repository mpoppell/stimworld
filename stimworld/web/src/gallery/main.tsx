import { createRoot } from "react-dom/client";
import "@static/theme.css";
import "../styles/fonts.css";
import "../styles/tokens.css";
import "../styles/base.css";
import "../styles/valley.css";
import { setState } from "../app/state/store";
import { Gallery } from "./Gallery";
import { sample } from "./sample";
import "./server";

setState(sample);
createRoot(document.getElementById("root")!).render(<Gallery />);
