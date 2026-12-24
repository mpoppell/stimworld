import { $ } from "../atoms/dom.js";


/* The window the thing sheet still draws in. It goes when the thing sheet moves. */
function connectDialog() { return $("#connect"); }
function closeConnect() { const d = connectDialog(); if (d.open) d.close(); }

export { closeConnect, connectDialog };
