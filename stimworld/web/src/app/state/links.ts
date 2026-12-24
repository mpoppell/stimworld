/* links (state)
   For: deciding whether an address is safe to tap.
   Remember: addresses come from Asana, email and things people type. Pass every one through here before it becomes a link. */

/** The address when it's web, email, phone or one of Stimworld's own, and null for anything else. */
export function safeHref(href: unknown): string | null {
  const text = String(href ?? "").trim();
  if (!text || /[\u0000-\u001f\u007f]/.test(text)) return null;
  if (/^(https?:\/\/|mailto:|tel:)/i.test(text)) return text;
  if (/^\/(?!\/)/.test(text) || text.startsWith("#") || text.startsWith("./") || text.startsWith("api/")) return text;
  return null;
}

/** Which window an event opens in: Home Assistant is the window around Stimworld, and Google Calendar gets its own. */
export function windowFor(link: string): "_top" | "_blank" { return link.startsWith("/") ? "_top" : "_blank"; }
