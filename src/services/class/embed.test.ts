import { expect, it } from "vitest";
import { embedUrl } from ".";

// Dummy id/key — never put real class-video links in the repo.
it("turns an Awesome Screenshot share link into an embed link", () => {
  expect(embedUrl("https://www.awesomescreenshot.com/video/12345678?key=0123456789abcdef0123456789abcdef"))
    .toBe("https://www.awesomescreenshot.com/embed?id=12345678&shareKey=0123456789abcdef0123456789abcdef");
  expect(embedUrl("https://example.com/video.mp4")).toBeNull();
});
