import { describe, expect, it } from "vitest";
import {
  checkTtsText, escapeXml, germanize, germanSsml, isGermanBrowserVoice, isGermanVoiceName,
  pickGermanVoice, plainGermanText, ssmlBody, ttsCacheMaterial,
} from "./germanSpeech";

describe("voice whitelist", () => {
  it("accepts only de-DE cloud voices that are not multilingual", () => {
    expect(isGermanVoiceName("de-DE-KatjaNeural")).toBe(true);
    expect(isGermanVoiceName("de-DE-ConradNeural")).toBe(true);
    expect(isGermanVoiceName("de-DE-Chirp3-HD-Kore")).toBe(true);
    expect(isGermanVoiceName("de-DE-SeraphinaMultilingualNeural")).toBe(false);
    expect(isGermanVoiceName("en-US-JennyMultilingualNeural")).toBe(false);
    expect(isGermanVoiceName("en-US-AriaNeural")).toBe(false);
    expect(isGermanVoiceName("de-AT-IngridNeural")).toBe(false);
  });
  it("browser voices must have a German language", () => {
    expect(isGermanBrowserVoice({ lang: "de-DE", name: "Anna" })).toBe(true);
    expect(isGermanBrowserVoice({ lang: "de_DE", name: "Google Deutsch" })).toBe(true);
    expect(isGermanBrowserVoice({ lang: "en-US", name: "Samantha" })).toBe(false);
    expect(isGermanBrowserVoice({ lang: "de-DE", name: "Microsoft Seraphina Multilingual" })).toBe(false);
  });
});

describe("pickGermanVoice never selects a non-German voice", () => {
  const en = { lang: "en-US", name: "Samantha" }, fr = { lang: "fr-FR", name: "Thomas" };
  const anna = { lang: "de-DE", name: "Anna" }, google = { lang: "de-DE", name: "Google Deutsch" }, grandma = { lang: "de-DE", name: "Grandma (Deutsch)" };
  it("returns null when there is no German voice", () => {
    expect(pickGermanVoice([en, fr])).toBeNull();
    expect(pickGermanVoice([])).toBeNull();
  });
  it("ignores a saved preference for a non-German voice", () => {
    expect(pickGermanVoice([en, anna], "Samantha")).toBe(anna);
    expect(pickGermanVoice([en], "Samantha")).toBeNull();
  });
  it("prefers the saved German voice, else the best-ranked one", () => {
    expect(pickGermanVoice([anna, google], "Anna")).toBe(anna);
    expect(pickGermanVoice([grandma, anna, google, en])).toBe(google);
  });
});

describe("germanize", () => {
  it("letters become German names, numbers German words", () => {
    expect(germanize("A")).toBe("Ah");
    expect(germanize("Das schreibt man mit W.")).toBe("Das schreibt man mit Weh.");
    expect(germanize("Ich bin 21.")).toBe("Ich bin einundzwanzig.");
    expect(germanize("47 und 99")).toBe("siebenundvierzig und neunundneunzig");
  });
  it("leaves times, decimals and words with digits alone", () => {
    expect(germanize("Es ist 8:00.")).toBe("Es ist 8:00.");
    expect(germanize("E-Mail")).toBe("E-Mail");
  });
});

describe("SSML", () => {
  it("always declares German and uses the voice", () => {
    const x = germanSsml("Hallo!");
    expect(x).toContain('xml:lang="de-DE"');
    expect(x).toContain('<voice name="de-DE-KatjaNeural">Hallo!</voice>');
    expect(x.startsWith("<speak ")).toBe(true);
  });
  it("slow speed uses prosody", () => {
    expect(germanSsml("Hallo", { rate: "slow" })).toContain('<prosody rate="-35%">Hallo</prosody>');
  });
  it("escapes text so it can't break the XML", () => {
    expect(germanSsml('Tom & "Jerry" <b>')).toContain("Tom &amp; &quot;Jerry&quot; &lt;b&gt;");
    expect(escapeXml("a'b")).toBe("a&apos;b");
  });
  it("turns – separators into short pauses (syllable rows sound natural)", () => {
    expect(ssmlBody("ma – me – mi")).toBe('mah<break time="300ms"/>meh<break time="300ms"/>mih'); // syllables spelled long (see german.ts)
    expect(ssmlBody("Karim: K – A – R")).toBe('Karim: Kah<break time="300ms"/>Ah<break time="300ms"/>Err');
    expect(plainGermanText("ma – me")).toBe("mah, meh");
  });
  it("refuses non-German or multilingual voices", () => {
    expect(() => germanSsml("Hallo", { voice: "en-US-JennyMultilingualNeural" })).toThrow();
    expect(() => germanSsml("Hallo", { voice: "de-DE-SeraphinaMultilingualNeural" })).toThrow();
  });
});

describe("checkTtsText", () => {
  it("accepts normal German, trims spaces", () => {
    expect(checkTtsText("  Wie   heißt du?  ")).toEqual({ ok: true, text: "Wie heißt du?" });
    expect(checkTtsText("21")).toEqual({ ok: true, text: "21" }); // read as "einundzwanzig"
  });
  it("rejects empty, too long and mostly non-Latin text", () => {
    expect(checkTtsText("   ")).toEqual({ ok: false, reason: "empty" });
    expect(checkTtsText("!! ?")).toEqual({ ok: false, reason: "empty" });
    expect(checkTtsText("a".repeat(301))).toEqual({ ok: false, reason: "too-long" });
    expect(checkTtsText("مرحبا كيف حالك")).toEqual({ ok: false, reason: "not-latin" });
    expect(checkTtsText("Привет, как дела")).toEqual({ ok: false, reason: "not-latin" });
  });
});

it("cache key material includes provider, voice, rate and text", () => {
  expect(ttsCacheMaterial("azure", "de-DE-KatjaNeural", "slow", "Hallo")).toBe("v2|azure|de-DE-KatjaNeural|slow|Hallo");
  expect(ttsCacheMaterial("mock", "de-DE-KatjaNeural", "slow", "Hallo")).not.toBe(ttsCacheMaterial("azure", "de-DE-KatjaNeural", "slow", "Hallo"));
});

it("voice names must be plain de-DE identifiers", () => {
  expect(isGermanVoiceName('de-DE-x"><evil')).toBe(false);
});

it("leaves dates, years and leading-zero numbers to the German voice", () => {
  expect(germanize("am 3. Mai")).toBe("am 3. Mai");
  expect(germanize("Ich bin 1990 geboren.")).toBe("Ich bin 1990 geboren.");
  expect(germanize("Vorwahl 030")).toBe("Vorwahl 030");
  expect(germanize("Ich bin 21. Und du?")).toBe("Ich bin einundzwanzig. Und du?");
  expect(germanize("2026")).toBe("zweitausendsechsundzwanzig");
});
