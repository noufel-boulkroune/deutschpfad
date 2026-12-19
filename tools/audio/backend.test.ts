import { describe, expect, it } from "vitest";
import { cacheMaterial, chooseBackend, clipInput, parseDevVars } from "./backend";

describe("audio backend", () => {
  it("uses the official Azure API when a key is present (env or .dev.vars)", () => {
    expect(chooseBackend({ AZURE_SPEECH_KEY: "k", AZURE_REGION: "germanywestcentral" })).toMatchObject({ id: "azure", region: "germanywestcentral", voice: "de-DE-KatjaNeural" });
    expect(chooseBackend({}, { AZURE_SPEECH_KEY: "k" })).toMatchObject({ id: "azure", region: "westeurope" });
  });
  it("falls back to Edge without a real key, or when forced", () => {
    expect(chooseBackend({}).id).toBe("edge");
    expect(chooseBackend({}, { AZURE_SPEECH_KEY: "paste-your-azure-speech-key-here" }).id).toBe("edge");
    expect(chooseBackend({ AZURE_SPEECH_KEY: "k", AUDIO_BACKEND: "edge" }).id).toBe("edge");
  });
  it("refuses non-German voices", () => {
    expect(() => chooseBackend({ VOICE: "de-DE-SeraphinaMultilingualNeural" })).toThrow();
  });
  it("keeps Edge cache keys unchanged and separates Azure clips", () => {
    const edge = chooseBackend({}), azure = chooseBackend({ AZURE_SPEECH_KEY: "k" });
    expect(cacheMaterial(edge, true, "Hallo")).toBe("de-DE-KatjaNeural|-35%|Hallo");
    expect(cacheMaterial(azure, true, "Hallo")).toBe("azure|de-DE-KatjaNeural|slow|Hallo");
    expect(clipInput(edge, "A")).toBe("Ah");
    expect(clipInput(azure, "A")).toBe("A"); // Azure's SSML builder names the letter
  });
  it("parses .dev.vars", () => {
    expect(parseDevVars("# c\nAZURE_SPEECH_KEY = \"abc\"\n\nAZURE_REGION=westeurope\n")).toEqual({ AZURE_SPEECH_KEY: "abc", AZURE_REGION: "westeurope" });
  });
});
