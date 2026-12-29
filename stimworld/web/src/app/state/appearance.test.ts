import { describe, expect, it } from "vitest";
import { keptFor } from "./appearance";

describe("the copy this browser keeps", () => {
  const pops = JSON.stringify({ user: "u-pops", text: 1.25, space: 0.75 });
  it("is used for the same account", () => expect(keptFor(pops, "u-pops")).toEqual({ text: 1.25, space: 0.75 }));
  it("never for another account", () => expect(keptFor(pops, "u-em")).toBeNull());
  it("nor when there's none, or it's broken", () => {
    expect(keptFor(null, "u-pops")).toBeNull();
    expect(keptFor("{oops", "u-pops")).toBeNull();
    expect(keptFor(JSON.stringify({ user: "u-pops", text: "big", space: 1 }), "u-pops")).toBeNull();
  });
});
