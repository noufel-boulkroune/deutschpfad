import { describe, expect, it } from "vitest";
import { embedAt, formatTime, parseTime, parseVideoLink } from "./videoLink";

// Dummy ids/keys only — never put real class-video links in the repo.
describe("class video links (device only)", () => {
  it("knows the players it can embed", () => {
    expect(parseVideoLink("https://www.awesomescreenshot.com/video/12345678?key=0123456789abcdef")).toMatchObject({ kind: "embed", embed: "https://www.awesomescreenshot.com/embed?id=12345678&shareKey=0123456789abcdef" });
    expect(parseVideoLink("https://youtu.be/abcDEF12345")).toMatchObject({ kind: "embed", embed: "https://www.youtube-nocookie.com/embed/abcDEF12345" });
    expect(parseVideoLink("https://www.youtube.com/watch?v=abcDEF12345&t=3")).toMatchObject({ host: "youtube" });
    expect(parseVideoLink("https://vimeo.com/123456")).toMatchObject({ embed: "https://player.vimeo.com/video/123456" });
    expect(parseVideoLink("https://drive.google.com/file/d/AbC_d-1/view")).toMatchObject({ embed: "https://drive.google.com/file/d/AbC_d-1/preview" });
  });
  it("plays video files directly; anything else opens in a new tab; only https", () => {
    expect(parseVideoLink("https://example.com/class.mp4")).toEqual({ kind: "direct", url: "https://example.com/class.mp4" });
    expect(parseVideoLink("https://example.com/page")).toMatchObject({ kind: "open" });
    expect(parseVideoLink("http://example.com/class.mp4")).toBeNull();
    expect(parseVideoLink("javascript:alert(1)")).toBeNull();
    expect(parseVideoLink("not a link")).toBeNull();
  });
  it("starts where you stopped when the player allows it", () => {
    const yt = parseVideoLink("https://youtu.be/abcDEF12345");
    if (yt?.kind !== "embed") throw new Error("expected embed");
    expect(embedAt(yt, 75)).toBe("https://www.youtube-nocookie.com/embed/abcDEF12345?start=75");
    expect(embedAt(yt, 0)).toBe(yt.embed);
  });
  it("times", () => {
    expect(formatTime(75)).toBe("1:15");
    expect(formatTime(3723)).toBe("1:02:03");
    expect(parseTime("12:30")).toBe(750);
    expect(parseTime("1:02:03")).toBe(3723);
    expect(parseTime("abc")).toBeNull();
  });
});
