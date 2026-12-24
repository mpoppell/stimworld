/* saved (state)
   For: small choices kept on this device, such as light or dark.
   Remember: a private window can refuse to save, so nothing may depend on it working. */
export const saved = {
  get(name: string, otherwise: string): string {
    try { return localStorage.getItem(name) ?? otherwise; } catch { return otherwise; }
  },
  set(name: string, value: string): void {
    try { localStorage.setItem(name, value); } catch { /* a private window */ }
  },
};
