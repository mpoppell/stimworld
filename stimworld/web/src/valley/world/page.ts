/* page (world)
   For: small helpers for words and addresses on the page.
   Remember: always check an address with safeHref before making it a link. */

export const $ = (s: string): any => document.querySelector(s);
/* An address that's safe to tap: web, email, phone, or one of Stimworld's own paths. Anything else gives null. */
export const safeHref = (href: unknown) => {
  const text = String(href ?? "").trim();
  if (!text || /[\u0000-\u001f\u007f]/.test(text)) return null;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(text) || /^\/(?!\/)/.test(text) || text.startsWith("#") || text.startsWith("./")) return text;
  return null;
};
export const esc = (v: unknown) => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

export const d = new Date();
