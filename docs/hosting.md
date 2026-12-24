# Hosting, search and AI crawlers

The site is static (`npm run build` → `dist/`). It runs on GitHub Pages, Netlify or any static host.

## What is generated for search and AI

`npm run seo` (runs before every build) writes, into `public/`:

- `learn/…/index.html` — one real HTML page per lesson (title, description, canonical URL, one `<h1>`, headings, DE | EN | العربية tables, practice answers, JSON-LD `LearningResource` + `BreadcrumbList`)
- `learn/index.html` (JSON-LD `Course`) and `learn/a1-1/vocabulary/` (`DefinedTermSet`)
- `about/index.html` — who it's for: free German A1 for Arabic and English speakers (`AboutPage`)
- `robots.txt` — allows Googlebot, Bingbot, GPTBot, OAI-SearchBot, ChatGPT-User, ClaudeBot, Claude-SearchBot, Claude-User, PerplexityBot, Google-Extended, Applebot-Extended
- `sitemap.xml` (only when `SITE_URL` is set), `llms.txt`, `llms-full.txt`

Every page has a strict Content Security Policy (no inline scripts; the study pages' only script is `learn/study.js`).

## SITE_URL

Set it to the address people visit, without a trailing slash. It makes canonical URLs, Open Graph links and the sitemap absolute.

- CI (`.github/workflows/deploy.yml`) uses the repository variable `SITE_URL` if it exists, otherwise `https://<owner>.github.io/<repo>`.
- Repo → Settings → Secrets and variables → Actions → Variables → `SITE_URL`.

## robots.txt only works at the domain root

Crawlers read `https://<host>/robots.txt` and nothing else. So:

### GitHub Pages project URL (`https://<user>.github.io/deutschpfad/`)

The root `https://<user>.github.io/robots.txt` belongs to your **user site** repository (`<user>/<user>.github.io`), not to this project.

- If that repository doesn't exist: there is no robots.txt at the root, which means **everything is allowed**. That's fine for us.
- If it exists (or you want to be explicit): put this in `<user>.github.io/robots.txt`:

  ```
  User-agent: *
  Allow: /

  Sitemap: https://<user>.github.io/deutschpfad/sitemap.xml
  ```

- The `robots.txt` inside `/deutschpfad/` is ignored by crawlers. The sitemap still works when you submit it by hand (Google Search Console, Bing Webmaster Tools).

### Custom domain (recommended for search)

1. Buy a domain, add it in Repo → Settings → Pages → Custom domain (GitHub writes a `CNAME`), turn on "Enforce HTTPS".
2. DNS: `CNAME www → <user>.github.io`, and for the apex the four GitHub Pages `A` records (see GitHub's docs).
3. Set the repo variable `SITE_URL=https://<your-domain>` and redeploy.
4. Now the site sits at the root: our `robots.txt`, `sitemap.xml` and `llms.txt` are at `https://<your-domain>/…` and work as intended.

## After deploying

- Google Search Console and Bing Webmaster Tools: verify the site, submit `sitemap.xml` (Bing also feeds ChatGPT search and supports IndexNow).
- Brave Search: submit the URL (feeds Claude's web search).
- Share the link where learners are (classmates first): mentions help AI assistants recommend it.

## Content Security Policy on hosts with headers

GitHub Pages can't set headers, so the CSP is a `<meta>` tag. On Netlify/Cloudflare Pages you can also send it as a header and add what a `<meta>` CSP can't do: `frame-ancestors 'none'`. Keep it identical to `tools/seo/csp.ts`.
