


/* ================= helpers ================= */

/* An address that's safe to tap: web, email, phone, or one of Stimworld's own paths. Anything else gives null. */
function safeHref(href) {
  const text = String(href ?? "").trim();
  if (!text || /[\u0000-\u001f\u007f]/.test(text)) return null;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(text)) return text;
  if (/^\/(?!\/)/.test(text) || text.startsWith("#") || text.startsWith("./") || text.startsWith("api/")) return text;
  return null;
}

function el(tag, attrs = {}, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") node.className = v;
    else if (k === "style" && typeof v === "object") { for (const [p, val] of Object.entries(v)) node.style.setProperty(p, val); }
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else if (k === "href" || k === "src") { const safe = safeHref(v); if (safe !== null) node.setAttribute(k, safe); }
    else if (v === true) node.setAttribute(k, "");
    else node.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid === null || kid === undefined || kid === false) continue;
    node.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return node;
}
const $ = (sel) => document.querySelector(sel);
// append, replaceChildren and friends skip null, undefined and false, like el() does, so
// `cond ? node : null` can never put the word "null" on screen
for (const proto of [Element.prototype, DocumentFragment.prototype]) {
  for (const name of ["append", "prepend", "replaceChildren", "after", "before"]) {
    const original = proto[name];
    if (typeof original !== "function") continue;
    proto[name] = function (...kids) {
      return original.apply(this, kids.filter((k) => k !== null && k !== undefined && k !== false));
    };
  }
}

function icon(name, cls = "") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 -960 960 960");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", `ic ${cls}`.trim());
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", (window.SW_ICONS || {})[name] || "");
  svg.append(path);
  return svg;
}
function iconButton(name, label, onclick, cls = "") {
  return el("button", { type: "button", class: `icon-btn state ${cls}`, title: label, "aria-label": label, onclick }, icon(name));
}
function button(kind, text, onclick, opts = {}) {
  return el("button", { type: opts.submit ? "submit" : "button", class: `btn ${kind} state ${opts.cls || ""}`,
    onclick, disabled: opts.disabled, id: opts.id, title: opts.title }, opts.icon ? icon(opts.icon) : null, text);
}
function chip(text, opts = {}) {
  return el("button", { type: "button", class: "chip state", "aria-pressed": opts.pressed === undefined ? null : String(!!opts.pressed),
    onclick: opts.onclick, disabled: opts.disabled, "data-m": opts.marker, title: opts.title },
  opts.pressed && !opts.dot ? icon("check") : opts.icon ? icon(opts.icon) : null,
  opts.dot ? el("span", { class: "dot", style: { background: opts.dot } }) : null, text,
  opts.trail || null);
}
function smallChip(text, colour) {
  return el("span", { class: "chip sm" }, colour ? el("span", { class: "dot", style: { background: colour } }) : null, text);
}
function seg(options, current, onpick, cls = "") {
  return el("div", { class: `seg ${cls}`, role: "group" }, options.map(([value, text]) => el("button", {
    type: "button", class: "state", "aria-pressed": String(current === value), onclick: () => onpick(value),
  }, current === value ? icon("check") : null, text)));
}
function outlined(labelText, control, cls = "") {
  const id = `f${Math.random().toString(36).slice(2, 8)}`;
  control.id = id;
  const wrap = el("div", { class: `field outlined ${cls}` }, control, el("label", { for: id }, labelText));
  if (control.tagName === "SELECT") wrap.append(el("span", { class: "arrow" }, icon("keyboard_arrow_down")));
  return wrap;
}
function select(opts, current, onchange, blank) {
  const s = el("select", { onchange: (e) => onchange(e.target.value) });
  if (blank) s.append(el("option", { value: "" }, blank));
  const seen = new Set();
  for (const o of opts) {
    const [v, text] = Array.isArray(o) ? o : typeof o === "string" ? [o, o] : [o.entity_id, `${o.name} (${o.entity_id})`];
    seen.add(v);
    s.append(el("option", { value: v, selected: v === current }, text));
  }
  if (current && !seen.has(current)) s.append(el("option", { value: current, selected: true }, current));
  return s;
}
function switchRow(text, checked, onchange) {
  return el("label", { class: "row-line" }, el("span", {}, text),
    el("span", { class: "m3-switch" },
      el("input", { type: "checkbox", role: "switch", checked, onchange: (e) => onchange(e.target.checked) }),
      el("span", { class: "track" }), el("span", { class: "handle" })));
}
function isPhone() { return window.matchMedia("(max-width: 599px)").matches; }

export { $, button, chip, el, icon, iconButton, isPhone, outlined, safeHref, seg, select, smallChip, switchRow };
