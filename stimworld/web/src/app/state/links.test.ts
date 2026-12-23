import { expect, test } from "vitest";
import { safeHref } from "./links";

test("web, email, phone and Stimworld's own addresses are safe", () => {
  for (const ok of ["https://a.b", "HTTP://a.b", "mailto:a@b.c", "tel:123", "/todo?x=1", "#/today", "./x", "api/files/1"]) expect(safeHref(ok)).toBe(ok);
});

test("anything that could run code or go somewhere hidden isn't", () => {
  for (const bad of ["javascript:alert(1)", " JaVaScRiPt:alert(1)", "java\nscript:alert(1)", "data:text/html,x", "//evil.example", "", null, undefined]) expect(safeHref(bad)).toBeNull();
});
