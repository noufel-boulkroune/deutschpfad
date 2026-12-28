# UI research for the DeutschPfad redesign (2026-12-28)

Tags: **[src]** read in the linked page · **[2nd]** secondary source or search summary · **[own]** my computation or judgement.
m3.material.io is script-rendered and could not be read; Material values come from Google's Android docs and Flutter source.

## 1. Type scale and line length
- Apple iOS: default **17 pt**, minimum **11 pt** [src: [HIG Typography](https://developer.apple.com/design/human-interface-guidelines/typography)].
- Dynamic Type "Large" (default), size/leading [src, same]: Large Title 34/41 · Title1 28/34 · Title2 22/28 · Title3 20/25 · Headline 17/22 semibold · Body 17/22 · Callout 16/21 · Subhead 15/20 · Footnote 13/18 · Caption1 12/16 · Caption2 11/13.
- Material 3 (sp/line) [src: [Compose M3](https://developer.android.com/develop/ui/compose/designsystems/material3)]: Display 57/64, 45/52, 36/44 · Headline 32/40, 28/36, 24/32 · Title 22/28, 16/24, 14/20 · Body 16/24, 14/20, 12/16 · Label 14/20, 12/16, 11/16. Five roles × L/M/S; the same page says a product need not use all 15.
- Line length: 45–90 characters [src: [Practical Typography](https://practicaltypography.com/line-length.html)]; WCAG 1.4.8 (AAA): ≤ 80, line spacing ≥ 1.5 [src: [W3C](https://www.w3.org/WAI/WCAG22/Understanding/visual-presentation.html)].
- For us [own]: body 17 px / 1.5 (already the app's value), measure `max-width: 65ch`, nothing below 13 px, sizes in `rem` so browser zoom / text size works. Arabic line-height 1.7.

## 2. Spacing, shape, targets
- Material: 8 dp grid, 4 dp for small elements; touch target 48×48 dp, ≥ 8 dp apart [2nd: [Spacing methods](https://material.io/design/layout/spacing-methods.html), [Android help](https://support.google.com/accessibility/android/answer/7101858)].
- Apple controls: default **44×44 pt**, minimum 28×28; ~12 pt padding around bezelled, ~24 pt around bezel-less elements [src: [HIG Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)].
- WCAG 2.5.8 (AA): **24×24 CSS px** or enough spacing [src: [W3C](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)]. This is a floor; we use 44 min, 48 primary.
- Radius: Material scale 4 / 8 / 12 / 16 / 28 dp [src/2nd: [Compose M3](https://developer.android.com/develop/ui/compose/designsystems/material3), [Flutter shape data](https://flutter.googlesource.com/mirrors/flutter/+/HEAD/dev/tools/gen_defaults/data/shape.json)]. Cards 16, buttons/inputs 12, sheets 24 top [own].

## 3. Colour
### How calm products do it
- Linear: central content prominent, navigation recedes; fewer, softer separators; neutrals moved from blue-ish to **warmer, less saturated gray** [src: [2026 refresh](https://linear.app/now/behind-the-latest-design-refresh)]. Themes built from base + accent + contrast in LCH; less brand colour mixed into neutrals [src: [redesign](https://linear.app/now/how-we-redesigned-the-linear-ui)].
- Stripe: perceptually uniform scales with contrast guaranteed by step distance [src: [accessible color systems](https://stripe.com/blog/accessible-color-systems)].
- Notion: warm off-whites and near-black, one blue for action [2nd, unofficial reconstruction: [open-design](https://open-design.ai/systems/notion/)].
- Warm off-white page + white card gives separation without borders or shadows [own].

### Dark theme
- Material 3 shows elevation mainly by **tonal (lighter) surfaces**, not shadow [src: [Compose M3](https://developer.android.com/develop/ui/compose/designsystems/material3)]. See also [M2 dark theme](https://m2.material.io/design/color/dark-theme.html).
- Current app dark is navy (#0f1420 / #171e2d, `src/styles/global.css`). Replace with charcoal: #16181D → #1E2128 → #272B33 [own].

### WCAG AA
Text 4.5:1; large text (≥ 24 px, or ≥ 18.66 px bold) 3:1 [src: [1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)]; UI component boundaries/states and meaningful graphics 3:1 [src: [1.4.11](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)].

Math [own]: channel c = v/255; lin = c/12.92 if c ≤ 0.04045 else ((c+0.055)/1.055)^2.4; L = 0.2126R+0.7152G+0.0722B; ratio = (Lmax+0.05)/(Lmin+0.05).
L values: paper .9399, white 1, ink .0165, muted .1213, green .1600, yellow .5276, success .2579, error .1898, info .1477, dark bg .0091, dark surface .0152.
Example: success on paper = (0.9399+0.05)/(0.2579+0.05) = 3.22.

### Candidate palette, measured
| Foreground | paper #FAF8F4 | white | dark #16181D | dark surf #1E2128 | White text on it | Verdict |
|---|---|---|---|---|---|---|
| ink #1F2328 | 14.89 | 15.80 | 1.12 | 1.02 | – | pass light; light theme only |
| muted #5B6270 | 5.78 | 6.13 | **2.90** | **2.63** | – | pass light; fails dark |
| green #2E7D5B | 4.71 | 5.00 | **3.55** | **3.22** | 5.00 | pass light; large/UI only on dark |
| yellow #F2B705 | **1.71** | **1.82** | 9.77 | 8.86 | **1.82** (ink on yellow 8.69) | never as text/icon on light; fill with ink text |
| success #2E9E5B | **3.22** | **3.41** | 5.21 | 4.72 | **3.41** | large/UI only on light |
| error #D64545 | **4.13** | **4.38** | **4.06** | **3.68** | **4.38** | fails small text everywhere |
| info #3A6EA5 | 5.01 | 5.31 | **3.34** | **3.03** | 5.31 | pass light; large/UI only on dark |

### Fixes
- Light: success **#1F7A45** (5.04 paper / 5.35 white / white on it 5.35; 4.71 on tint #E6F4EB). Error **#B93434** (5.49 / 5.83 / 5.83; 5.01 on #FBEAEA). Info stays; on tints #35648F (5.87; 5.41 on #E8F0F8). Yellow stays as fill; yellow-family text #855F00 (5.45 paper; 5.21 on #FFF3CC).
- Brand: #2E7D5B passes on paper/white but is **4.35 on #F2EFE8** and 4.29 on green tint #E3F1EA → use #25664A (6.43 on paper) there and for pressed.
- Dark: separate lighter values (table below). Filled buttons in dark = light green with near-black text (8.74).

## 4. Fonts
| Font | Axis / licence | woff2 measured [own, fontsource CDN] |
|---|---|---|
| [Inter](https://fontsource.org/fonts/inter/about) | variable, OFL-1.1 | latin wght 49 KB (latin-ext 82 KB) |
| [Noto Sans](https://fontsource.org/fonts/noto-sans/about) | variable, OFL-1.1 | latin 45 KB |
| [Lexend](https://fontsource.org/fonts/lexend/about) | variable, OFL-1.1 | latin 42 KB |
| [Atkinson Hyperlegible Next](https://fontsource.org/fonts/atkinson-hyperlegible-next/about) | variable 200–800, OFL-1.1 | latin 33 KB (static 400: 12 KB) |
| [IBM Plex Sans Arabic](https://fontsource.org/fonts/ibm-plex-sans-arabic/about) | **static**, OFL-1.1 | 39 KB (400) + 42 KB (600) |
| [Noto Sans Arabic](https://fontsource.org/fonts/noto-sans-arabic/about) | variable, OFL-1.1 | 162 KB |
| [Readex Pro](https://fontsource.org/fonts/readex-pro/about) | variable, OFL-1.1 | arabic 21 KB |
| [Cairo](https://fontsource.org/fonts/cairo/about) | variable, OFL-1.1 | arabic 28 KB |

- German: ä ö ü ß are in U+0000–00FF and „ “ in U+201C–201E, both in the standard latin subset; capital ẞ (U+1E9E) needs latin-ext or a custom subset [own; verify glyphs visually before shipping].
- Readability evidence is weak. Atkinson was designed for low vision, not dyslexia ([about](https://fonts.google.com/specimen/Atkinson+Hyperlegible/about)). An informal [community survey](https://github.com/thibaudcolas/readability-group-survey) found it good but not clearly better than other free fonts; dyslexia-specific fonts scored poorly [2nd]. A 48-reader eye-tracking study found sans, roman, monospaced styles helped dyslexic readers over serif, italic, proportional [2nd]. Lexend's claims come mainly from its developer [2nd]. Do not advertise any font as "dyslexia-friendly".
- Arabic pairing: match visual size (`size-adjust`), give Arabic ~10–15 % more line-height [2nd: [guide](https://madegooddesigns.com/?p=191981)]; match weight by eye. Readex Pro extends Lexend to Arabic with a flat baseline [2nd: [Material blog](https://material.io/blog/readex-pro-legibility-arabic-type-design)].

**Recommendation: Atkinson Hyperlegible Next (Latin) + IBM Plex Sans Arabic.**
- Atkinson separates look-alikes (I l 1, O 0), useful for someone learning German spelling and sounds; small, variable, OFL.
- Plex Arabic: open, clear naskh-influenced sans, small static files (~80 KB for 400 + 600), OFL. Use only 400/600 in both scripts so weights match.
- Total ≈ 115 KB, self-hosted (CSP allows no third-party fonts), `unicode-range` + `font-display: swap`, precached for offline.
- Start with `size-adjust: 105%` on the Arabic face and tune on screenshots [own]; test "Ich heiße … / اسمي …" side by side.
- Fallback choice if it looks too wide/quirky: Inter + the same Arabic.

## 5. Navigation
- Apple: tab bar is for navigation not actions; keep visible; few tabs; no overflow "More"; **always label**, single words; never hide or disable tabs; sidebar on larger screens when useful [src: [HIG Tab bars](https://developer.apple.com/design/human-interface-guidelines/tab-bars)].
- Material: navigation bar for **3–5** equal destinations on compact screens; navigation rail on larger ones; not both at once [2nd/src: [Compose M3](https://developer.android.com/develop/ui/compose/designsystems/material3), [rail](https://m2.material.io/components/navigation-rail)].
- For us [own]: keep Today · Learn · Practice · Me. < 840 px: bottom bar, icon + label ≥ 13 px. ≥ 840 px: side rail on the inline-start edge (flips in RTL), content column ≤ 720 px. During a lesson, replace tabs with the ActionBar and a Back/Close.

## 6. Components
- **Buttons** [own, after M3 emphasis levels]: one filled primary per screen; secondary = tonal/outlined; tertiary = text. Primary full-width in ActionBar, 52 px. Destructive = error colour, never next to the primary without a gap.
- **Sheets** [src: [HIG Sheets](https://developer.apple.com/design/human-interface-guidelines/sheets)]: scoped task in context; one at a time; grabber when resizable; swipe-down to dismiss **plus** a visible Close; confirm if unsaved; long multistep flows deserve a full screen.
- **Dialogs**: only for a blocking decision (delete, reset). Bottom sheets suit mobile choices and explanations (answer feedback, Explain); on wide screens use a centred dialog [2nd: [NN/g](https://www.nngroup.com/articles/bottom-sheet/)].
- **Snackbar/toast**: one at a time, ≤ 1 action, not "Dismiss" [src: [Material](https://m1.material.io/components/snackbars-toasts.html)]; 4–10 s [2nd: [Material](https://material.io/components/snackbars)]. Apple advises minimising auto-dismissing UI [src: HIG Accessibility]: never put lesson feedback or the only Undo in a toast.
- **Progress** [own]: in-lesson linear bar "step x of y" (text + bar); ring for Stunde; no percentages competing on one screen; `role="progressbar"`.
- **Empty states**: say the status, teach how to fill it, give a button [src: [NN/g](https://www.nngroup.com/articles/empty-state-interface-design/)].
- **Loading**: < 1 s nothing; 2–10 s skeleton (full page) or spinner (one module); > 10 s progress bar [src: [NN/g](https://www.nngroup.com/articles/skeleton-screens/)].
- **Feedback** never by colour alone: icon + word + colour [src: HIG Accessibility].

## 7. Motion
- M3 durations: short 50/100/150/200 · medium 250/300/350/400 · long 450–600 · extra-long 700–1000 ms. Easing: standard (0.2,0,0,1) · decelerate/enter (0.05,0.7,0.1,1) · accelerate/exit (0.3,0,0.8,0.15) [src: [Flutter motion.dart](https://raw.githubusercontent.com/flutter/flutter/master/packages/flutter/lib/src/material/motion.dart)]. Longer for larger travel [src: [MDC Motion](https://github.com/material-components/material-components-android/blob/master/docs/theming/Motion.md)].
- Apple Reduce Motion: cut bounce, avoid zoom/depth motion, replace slides with fades [src: HIG Accessibility].
- Web: [`prefers-reduced-motion`](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion): remove translate/scale/confetti, keep ≤ 100 ms opacity; never hide information inside an animation.

## 8. RTL (Arabic)
From [Material bidirectionality](https://m1.material.io/usability/bidirectionality.html) [src]:
- **Mirror:** layout, back/forward and directional arrows, progress bars (fill right→left), linear time/calendars, volume icon with slider.
- **Do not mirror:** media play/fast-forward buttons and the media progress (audio scrubber) — "direction of the tape"; clocks and clockwise/refresh arrows; circular progress; non-directional icons; right-hand-held objects; slashes.
- Checkmarks: not covered there; keep unmirrored (common practice, sources differ [2nd: [Spectrum](https://spectrum.adobe.com/page/bi-directionality)]).
- For us [own]: German strings inside Arabic UI get `lang="de" dir="ltr"` (or `<bdi>`); letter/word tiles, fill-in gaps and karaoke for German stay LTR; lesson progress bar mirrors, audio bar does not; speaker icon on replay: keep as is. Use CSS logical properties. Zero letter-spacing and no uppercase/italic on Arabic.

## Design rules for DeutschPfad
1. One primary action per screen, in the bottom ActionBar.
2. German is the biggest thing on a learning card (28–34 px); translation is secondary.
3. Body 17 px/1.5 (Arabic 1.7); nothing under 13 px; rem units.
4. Text column ≤ 65ch.
5. Space only in steps of 4 (mostly 8, 16, 24).
6. Targets ≥ 44 px, primary 52 px, ≥ 8 px apart.
7. Neutrals do the layout; green means "act/current"; yellow is a small highlight fill, never text on light.
8. Success/error/info only for meaning, always with icon + words.
9. Depth: light = surface on paper, hairline at most; dark = lighter charcoal, no navy, no heavy shadows.
10. Four labelled tabs; rail on wide screens; hidden only inside a focused lesson.
11. Sheets for context (feedback, explain); dialogs only for destructive decisions; toasts only for low-stakes confirmations.
12. Every empty screen says what it is and offers the next step.
13. Motion explains change, 100–300 ms; respect reduced motion.
14. Logical CSS properties; German always LTR; audio controls never mirror.
15. Check every screen in EN/AR × light/dark at 390 and 1280 px; contrast AA.

## Proposed tokens
Ratios are against (bg / surface) unless noted [own].

| Token | Light | ratio | Dark | ratio |
|---|---|---|---|---|
| bg | #FAF8F4 | – | #16181D | – |
| surface | #FFFFFF | – | #1E2128 | – |
| surface-2 | #F2EFE8 | – | #272B33 | – |
| ink | #1F2328 | 14.89 / 15.80 | #ECEAE5 | 14.77 / 13.40 |
| muted | #5B6270 | 5.78 / 6.13 | #A9AEB8 | 7.98 / 7.24 |
| hairline (decorative) | #E6E2D9 | n/a | #30343D | n/a |
| border-control | #8A8780 | 3.38 / 3.58 | #6E7480 | 3.78 / 3.43 |
| brand | #2E7D5B | 4.71 / 5.00 | #6CC79E | 8.71 / 7.90 |
| on-brand | #FFFFFF | 5.00 on brand | #0F1A15 | 8.74 on brand |
| brand-strong (pressed, on tints) | #25664A | 6.43 / 6.82 | #86D4B1 | 10.20 / 9.26 |
| accent (fill) | #F2B705 | ink on it 8.69 | #F2B705 | 9.77 / 8.86 |
| accent-text | #855F00 | 5.45 / 5.78 | #F5D36B | 8.94 on #3A3012 |
| success | #1F7A45 | 5.04 / 5.35 | #6FD08F | 9.38 / 8.51 |
| error | #B93434 | 5.49 / 5.83 | #FF8F8A | 8.07 / 7.33 |
| info | #35648F | 5.87 / 6.23 | #8DBBE8 | 8.80 / 7.98 |
| success tint | #E6F4EB | success 4.71 | #173526 | success 7.05 |
| error tint | #FBEAEA | error 5.01 | #3D2023 | error 6.68 |
| info tint | #E8F0F8 | info 5.41 | #1B2D40 | info 6.96 |
| accent tint | #FFF3CC | ink 14.25 | #3A3012 | accent-text 8.94 |

On white-text buttons in light: success 5.35, error 5.83, info 6.23. In dark use #0F1A15 text on the light semantic fills (success 9.41, error 8.10, info 8.83).
Focus ring: 2 px brand, 2 px offset (≥ 3:1 in both themes).

| Type (size/line, weight) | | Space | | Radius | | Duration | |
|---|---|---|---|---|---|---|---|
| hero-de 34/42 600 | | 1: 4 | | sm 8 | chips | fast 100 ms | press, fade |
| h1 28/34 600 | | 2: 8 | | md 12 | buttons, inputs | base 200 ms | state, toast |
| h2 22/28 600 | | 3: 12 | | lg 16 | cards | slow 300 ms | sheet, page |
| h3 19/26 600 | | 4: 16 | | xl 24 | sheet top | exit 150–200 ms | |
| body 17/26 400 | | 6: 24 | | full 999 | pills | | |
| small 15/22 400 | | 8: 32 | | | | | |
| caption 13/18 600 | | 12: 48 | | | | | |
