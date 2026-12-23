import { createRoot } from "react-dom/client";
import "@static/theme.css";
import "../styles/tokens.css";
import "../styles/base.css";
import { Gallery } from "./Gallery";

createRoot(document.getElementById("root")!).render(<Gallery />);
