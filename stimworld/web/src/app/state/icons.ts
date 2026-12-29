/* icons (state)
   For: the size of an icon, as one of the four shared sizes in styles/tokens.css (small, medium, large, extra large).
   Remember: they follow the text size, so an icon beside words grows and shrinks with them. */

/** The shared size nearest the pixels asked for: 14–16 small, 18–20 medium, 24 large, 28 and more extra large. */
export function iconSize(px: number): string {
  const name = px <= 16 ? "sm" : px <= 20 ? "md" : px <= 24 ? "lg" : "xl";
  return `var(--icon-${name})`;
}
