import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS helper shared with the node script
import { pick } from "./commons.mjs";

const info = (license: string) => ({ thumburl: "t.jpg", descriptionurl: "page", extmetadata: { LicenseShortName: { value: license }, Artist: { value: "<a>Ann</a>" } } });

describe("commons pictures", () => {
  it("keeps free licences with their credit", () => {
    for (const l of ["CC0", "Public domain", "CC BY 4.0", "CC BY-SA 3.0"]) expect(pick(info(l)), l).toMatchObject({ author: "Ann", license: l });
  });
  it("refuses everything else", () => {
    for (const l of ["CC BY-NC 4.0", "CC BY-ND 2.0", "Fair use", "GFDL", ""]) expect(pick(info(l)), l).toBeNull();
  });
});
