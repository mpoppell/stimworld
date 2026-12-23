import { S } from "./store.js";

function streamById(id) { return S.streams.find((s) => s.id === id); }
function label(ctx) { return { home: "Home", work: "Work", both: "Both" }[ctx] || ctx; }

export { label, streamById };
