// Where React draws the pages that have moved. The old render() puts it in the page.
import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { CurrentPage } from "../../app/pages/CurrentPage";

export const host = document.createElement("div");
createRoot(host).render(createElement(CurrentPage));
