# Typography

One place defines every font token and the reading styles: `src/styles/typography.css` (imported by `src/styles/index.css`). All fonts are self-hosted; the site no longer loads anything from Google Fonts (works offline and under a strict CSP; `font-src 'self'` is enough).

## Fonts chosen

| Role | Token / Tailwind | Font | Why |
|---|---|---|---|
| Content: lesson text, callouts, tables, captions, questions, descriptions, every text box | `--font-content` (`font-content`, alias `font-serif`) | **Literata** (variable, 400-700, roman + italic) | Book serif made for long reading on screens. Compared with Source Serif 4, Inter and IBM Plex Sans on `H2SO4, Fe3+, 6.02 x 10^23 mol^-1, delta H = -286 kJ mol^-1, Kc = [C]^c[D]^d / [A]^a[B]^b, Ka`: Literata has the sturdiest, most open digits (clear 0 / O, 1 / l / I, 3 / 8, 5 / 6), lining numerals by default, tabular numerals and a slashed zero available, a real minus sign and times sign, and its heavier strokes keep subscripts and superscripts legible at 72% size. Source Serif 4 is lighter and its small sub/superscripts get thin. |
| UI chrome: nav, buttons, labels, chips | `--font-sans` (`font-sans`) | IBM Plex Sans (400/500/600/700 + 400 italic, latin + latin-ext) | Unchanged look of the interface. |
| Page and card titles in chrome | `--font-display` (`font-display`) | Space Grotesk (500/600/700) | Unchanged. |
| True code / identifiers only | `--font-mono` (`font-mono`) | IBM Plex Mono (400/500) | Lesson codes, ids. Never used for chemistry text. |
| Arrows and maths glyphs Literata lacks | fallback in `--font-serif` | "Elab Symbols" = Noto Sans Math subset (29 KB) | Equilibrium harpoons, reaction arrows, extra operators. Only downloaded when such a character appears. |

Licences: Literata and Noto Sans Math are SIL Open Font License 1.1 (texts in `public/fonts/OFL-*.txt`); IBM Plex and Space Grotesk (via `@fontsource`) are also OFL 1.1. Literata files in `public/fonts` are our own subset of the upstream variable font (weight axis limited to 400-700, optical size fixed at the 14 px text cut, features kept: `lnum tnum pnum zero subs sups sinf frac liga kern`), split by `unicode-range` into latin (about 53 KB), greek (17 KB, for delta, alpha, sigma) and ext (50 KB, latin-ext, maths, arrows) per style, so a normal lesson downloads about 55 KB (roman) plus 53 KB only if it uses italics. All faces use `font-display: swap`; the roman latin file is preloaded from `index.html`.

## Tokens

```css
--font-display / --font-sans / --font-serif / --font-content / --font-mono      (typography.css, @theme static)
--content-size: 1.125rem   --content-leading: 1.7   --content-measure: 72ch   --content-field-size: 1.0625rem
```

Never write a font family in a component. Use the Tailwind utilities (`font-sans`, `font-display`, `font-mono`, `font-content`) or `var(--font-*)`. `npm run test:typography` fails if a `font-[...]` utility or a literal `font-family` appears in app code (simulation engines and their CSS are excepted on purpose).

## How to use

- **Any block of text people read or write**: add `elab-content` to its container (18 px, line-height 1.7, lining numerals, book serif, headings in the same face, tables with tabular numerals, uppercase tags and buttons stay sans). `elab-content-sm` (16 px) and `elab-content-xs` (15 px) lower the size for descriptions, cards and dense lists. `elab-prose` limits running text to 72 characters. `elab-zero` turns on the slashed zero.
- **Already applied to**: student Learn lesson pages and the admin "Preview as Student" (`LearnBlocksLayout className="mt-6 elab-content"`), the older concept / section / welcome pages, the Rich Text editor surface (shares `RICH_TEXT_TYPOGRAPHY` with the student view), question stems and options (student challenge, admin preview, Question Builder preview), question bank rows, resource and simulation descriptions, the compact row summaries of every admin list.
- **Text boxes**: every `textarea`, `contenteditable` and text / search / number `input` (outside `.elab-sim`) uses the content face with lining numerals via a global rule; textareas and the rich text surface are 17 px, single-line fields default to 16 px (a `text-sm` / `text-xs` utility on a field still wins for deliberately compact inputs). URL and e-mail fields stay sans.
- **Sub and superscripts**: global rule on `sub, sup` (72% size, `line-height: 0`, relative offset, lining numerals), so they never grow the line box. Authors keep typing `<sub>` / `<sup>` in Rich Text, or `H_2`, `x^2`, `\( ... \)` in the other fields; storage is unchanged.
- **Dark mode**: same face; ink colour tokens unchanged, content gets +0.004em tracking. The lesson body text uses `--color-ink` (it was the softer `--color-ink-soft`).
- **Simulations**: their own UIs keep their CSS (`.elab-sim`); only text blocks around them follow the content style.

## Verification

`npm run test:typography` (static: tokens in one place, no Google Fonts, woff2 + swap + unicode-range, size budget, rules present). `npm run verify:typography-compact` renders a chemistry lesson, the Rich Text editor, the lesson editor and the question bank in Chromium (light, dark; 1366x768 and 1920x1080); run it with `--dist <old build> --label before --legacy-google-fonts` to reproduce the before shots.
