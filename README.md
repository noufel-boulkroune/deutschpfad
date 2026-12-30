# DeutschPfad

A free website for learning German from zero (level A1.1), with explanations in **English and Arabic**.

**Open it:** https://noufel-boulkroune.github.io/deutschpfad/ · [ابدأ بالعربية](https://noufel-boulkroune.github.io/deutschpfad/ar/)

Press **Continue** and the site picks your next step, about 5 minutes long. Do one or many.

## What you get
- Words, phrases and grammar in a real class order, starting with letters and sounds.
- Pictures and German audio, at normal and slow speed.
- You learn a word first, and practise it after.
- Speaking practice with word-by-word feedback (in browsers with speech recognition), also hands-free.
- Listening: short dialogues and stories.
- Review that brings words back before you forget them.
- Works on phone and computer, light and dark, and offline after the first visit.
- No account needed, no ads, no tracking. Progress stays in your browser; an account is optional and only syncs it.
- Practise with your own AI (ChatGPT, Claude or Gemini) through ready-made lesson prompts, or the [MCP server](mcp/README.md).

## Run it locally
You need Node.js 24 or newer.
```
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm run check` | Types, lint and tests |
| `npm run build` | Production site in `dist/` |
| `npm run e2e` | Browser tests (phone and desktop, English and Arabic) |
| `npm run audio` | Audio for new German text (needs ffmpeg) |

## Built with
React, TypeScript, Vite, Zustand, ts-fsrs, Vitest and Playwright.

```
src/content    course data (JSON)
src/domain     learning rules (pure, tested)
src/store      progress (saved in the browser)
src/features   screens
tools          audio, pictures and study-page builders
```

Hosting and search engines: [docs/hosting.md](docs/hosting.md).

## Credits
- Pictures: [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) © Microsoft, MIT license.
- Lessons are original material that follows a typical A1 course order.
