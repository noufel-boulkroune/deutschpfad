import { describe, expect, it } from "vitest";
import { codeVariants } from "./index";

describe("class code as typed on a phone", () => {
  it("tries the code as typed and with a lower-case first letter (keyboards capitalise it)", () => {
    expect(codeVariants("  Abc-def-123 ")).toEqual(["Abc-def-123", "abc-def-123"]);
    expect(codeVariants("abc-def-123")).toEqual(["abc-def-123"]);
    expect(codeVariants("Two  spaces")).toEqual(["Two  spaces", "two  spaces"]); // inner spaces kept (the lock tool only trims)
    expect(codeVariants("   ")).toEqual([]);
  });
});
