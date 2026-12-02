# Vercel Geist color system: dark-mode research for a shadcn recolor

Researched 2026-12-02. All values come from Vercel-owned sources: the Geist docs at `vercel.com/geist/*` (including their `.md` versions), the CSS bundle those pages load, and Vercel GitHub repos. No third-party blogs were used, not even to find sources.

## Summary

- Geist has **10 color scales**: `backgrounds` (2 steps), plus `gray`, `gray-alpha`, `blue`, `red`, `amber`, `green`, `teal`, `purple`, and `pink` (10 steps each, from 100 to 1000). Each step number means the same job on every scale: 100–300 are component backgrounds (default, hover, active), 400–600 are borders (default, hover, active), 700–800 are high-contrast fills (default, hover), and 900–1000 are text and icons (secondary, primary). [colors]
- The exposed tokens are `--ds-<scale>-<step>`, for example `--ds-gray-100`. On vercel.com they are built as `hsla(var(--ds-gray-100-value), 1)` from an HSL triplet. For displays that support P3, the accent scales (blue, red, amber, green, teal, purple, pink) are overridden with `oklch()` values. Gray and the backgrounds are neutral and have no P3 override. [css]
- Dark mode is turned on by the class selector `.dark, .dark-theme, .invert-theme`. [css]
- **Dark mode is near-black and neutral.** `background-100` is `#0a0a0a` and `background-200` is `#000000`. Primary text is gray-1000 (`#ededed`); secondary text is gray-900 (`#a1a1a1`). The default border is gray-400 (`#2e2e2e`). [css]
- The **primary button is inverted**: in dark mode it is a light gray-1000 fill (`#ededed`) with background-100 text (`#0a0a0a`), and hover goes to `hsl(0,0%,80%)`. Blue is reserved for focus, links, and info/"success" states. [button page markup]
- Geist's legacy **"success" color is blue**, not green: `--geist-success: #0070f3`, and the Success Note uses the blue scale. The newer Badge guidance maps **green to healthy** and blue to informational or production. The **Ready status dot is cyan** (`#50e3c2`), not green. Details are in the usage rules below.

Source keys used in this document:

- **[colors]**: https://vercel.com/geist/colors (also https://vercel.com/geist/colors.md)
- **[css]**: https://vercel.com/vc-ap-b3331f/_next/static/immutable/chunks/0x3f4asy1it02.css. This is the content-hashed global stylesheet loaded by every `vercel.com/geist/*` page on 2026-12-02. The hash will change on future deploys; to find the current file, open any `/geist/*` page and look for the stylesheet that defines `--ds-gray-100-value`.
- **[materials]**, **[button]**, **[badge]**, **[status-dot]**, **[note]**, **[input]**, **[typography]**, **[intro]**: the matching `https://vercel.com/geist/<name>` page, both its server-rendered HTML and its `.md` version.
- **[design.md]**: https://vercel.com/design.md, Vercel's brand-artifact guide. It covers reports, marketing pages, and slides, and **explicitly says it is not for product UI**.
- **[vbg]**: https://vercel.com/geist/vercel-brand.css, the stylesheet behind design.md (marketing and report artifacts).

---

## 1. Scales and what each step is for

From [colors]:

| Step | Usage |
|---|---|
| 100 | Default background |
| 200 | Hover background |
| 300 | Active background |
| 400 | Default border |
| 500 | Hover border |
| 600 | Active border |
| 700 | High-contrast background |
| 800 | Hover high-contrast background |
| 900 | Secondary text and icons |
| 1000 | Primary text and icons |

Further guidance from [colors]:

- **Backgrounds.** "Background 1" (`--ds-background-100`) is the default element background, and "in most instances, you should use Background 1, especially when color is being placed on top." "Background 2" (`--ds-background-200`) is a secondary background, "used sparingly when a subtle background differentiation is needed."
- **Component backgrounds 1–3.** If a component's default background is Background 1, use gray-100 for hover and gray-200 for active. On small elements like badges, use step 200 or 300 as the background.
- **Borders 4–6.** "Use solid gray by default. Use the matching gray-alpha step only when the edge needs to blend with its surface."
- **Gray vs. gray-alpha.** Use gray for text, icons, fills, borders, and dividers by default. Use gray-alpha only when the background should show through, such as shadows or overlays. "Draw each border once": overlapping alpha borders make their intersections stand out. "Keep material shadows translucent": opaque shadows leave a gray halo.
- **P3.** "P3 colors are used on supported browsers and displays."

## 2. Dark-mode token values (exact, from [css])

Columns:

- **Dark HSL (source)** is the exact triplet in `.dark, .dark-theme, .invert-theme { --ds-*-value: … }`.
- **Dark hex (computed)** is that HSL converted to sRGB hex by script. The hex is not written in the source.
- **Dark P3 oklch (source)** is the exact value inside `@media (color-gamut: p3) { @supports (color: oklch(0 0 0)) { .dark, … { --ds-*: oklch(…) } } }`. On P3 displays this value **replaces** the HSL one.
- **Light** columns come from the `:root, :host, .light-theme …` blocks.

Two quirks are reproduced exactly as published:

- In dark mode, red-600 and red-700 share an HSL value, and so do purple-600 and purple-700.
- Dark amber-900 has a different HSL value from amber-800, but both share the same P3 oklch value.

### Backgrounds, gray, and accent scales

| Token | Dark HSL (source) | Dark hex (computed) | Dark P3 oklch (source) | Light HSL (source) | Light hex (computed) |
|---|---|---|---|---|---|
| `--ds-background-100` | `hsl(0, 0%, 4%)` | `#0a0a0a` | n/a | `hsl(0, 0%, 100%)` | `#ffffff` |
| `--ds-background-200` | `hsl(0, 0%, 0%)` | `#000000` | n/a | `hsl(0, 0%, 98%)` | `#fafafa` |
| `--ds-gray-100` | `hsl(0, 0%, 10%)` | `#1a1a1a` | n/a (no P3 override) | `hsl(0, 0%, 95%)` | `#f2f2f2` |
| `--ds-gray-200` | `hsl(0, 0%, 12%)` | `#1f1f1f` | n/a (no P3 override) | `hsl(0, 0%, 92%)` | `#ebebeb` |
| `--ds-gray-300` | `hsl(0, 0%, 16%)` | `#292929` | n/a (no P3 override) | `hsl(0, 0%, 90%)` | `#e6e6e6` |
| `--ds-gray-400` | `hsl(0, 0%, 18%)` | `#2e2e2e` | n/a (no P3 override) | `hsl(0, 0%, 92%)` | `#ebebeb` |
| `--ds-gray-500` | `hsl(0, 0%, 27%)` | `#454545` | n/a (no P3 override) | `hsl(0, 0%, 79%)` | `#c9c9c9` |
| `--ds-gray-600` | `hsl(0, 0%, 53%)` | `#878787` | n/a (no P3 override) | `hsl(0, 0%, 66%)` | `#a8a8a8` |
| `--ds-gray-700` | `hsl(0, 0%, 56%)` | `#8f8f8f` | n/a (no P3 override) | `hsl(0, 0%, 56%)` | `#8f8f8f` |
| `--ds-gray-800` | `hsl(0, 0%, 49%)` | `#7d7d7d` | n/a (no P3 override) | `hsl(0, 0%, 49%)` | `#7d7d7d` |
| `--ds-gray-900` | `hsl(0, 0%, 63%)` | `#a1a1a1` | n/a (no P3 override) | `hsl(0, 0%, 30%)` | `#4c4c4c` |
| `--ds-gray-1000` | `hsl(0, 0%, 93%)` | `#ededed` | n/a (no P3 override) | `hsl(0, 0%, 9%)` | `#171717` |
| `--ds-blue-100` | `hsl(216, 50%, 12%)` | `#0f1c2e` | `oklch(22.17% .069 259.89)` | `hsl(212, 100%, 97%)` | `#f0f7ff` |
| `--ds-blue-200` | `hsl(214, 59%, 15%)` | `#10233d` | `oklch(25.45% .0811 255.8)` | `hsl(210, 100%, 96%)` | `#ebf5ff` |
| `--ds-blue-300` | `hsl(213, 71%, 20%)` | `#0f2f57` | `oklch(30.86% .1022 255.21)` | `hsl(210, 100%, 94%)` | `#e0f0ff` |
| `--ds-blue-400` | `hsl(212, 78%, 23%)` | `#0d3868` | `oklch(34.1% .121 254.74)` | `hsl(209, 100%, 90%)` | `#cce6ff` |
| `--ds-blue-500` | `hsl(211, 86%, 27%)` | `#0a4380` | `oklch(38.5% .1403 254.4)` | `hsl(209, 100%, 80%)` | `#99ceff` |
| `--ds-blue-600` | `hsl(206, 100%, 50%)` | `#0090ff` | `oklch(64.94% .1982 251.813)` | `hsl(208, 100%, 66%)` | `#52aeff` |
| `--ds-blue-700` | `hsl(212, 100%, 48%)` | `#0072f5` | `oklch(57.61% .2321 258.23)` | `hsl(212, 100%, 48%)` | `#0072f5` |
| `--ds-blue-800` | `hsl(212, 100%, 41%)` | `#0062d1` | `oklch(51.51% .2307 257.85)` | `hsl(212, 100%, 41%)` | `#0062d1` |
| `--ds-blue-900` | `hsl(210, 100%, 66%)` | `#52a8ff` | `oklch(71.7% .1648 250.794)` | `hsl(211, 100%, 42%)` | `#0068d6` |
| `--ds-blue-1000` | `hsl(206, 100%, 96%)` | `#ebf6ff` | `oklch(96.75% .0179 242.423)` | `hsl(211, 100%, 15%)` | `#00254c` |
| `--ds-red-100` | `hsl(357, 37%, 12%)` | `#2a1314` | `oklch(22.1% .0657 15.11)` | `hsl(0, 100%, 97%)` | `#fff0f0` |
| `--ds-red-200` | `hsl(357, 46%, 16%)` | `#3c1618` | `oklch(25.93% .0834 19.02)` | `hsl(0, 100%, 96%)` | `#ffebeb` |
| `--ds-red-300` | `hsl(356, 54%, 22%)` | `#561a1e` | `oklch(31.47% .1105 20.96)` | `hsl(0, 100%, 95%)` | `#ffe5e5` |
| `--ds-red-400` | `hsl(357, 55%, 26%)` | `#671e21` | `oklch(35.27% .1273 21.23)` | `hsl(0, 90%, 92%)` | `#fdd8d8` |
| `--ds-red-500` | `hsl(357, 60%, 32%)` | `#832126` | `oklch(40.68% .1479 23.16)` | `hsl(0, 82%, 85%)` | `#f8b9b9` |
| `--ds-red-600` | `hsl(358, 75%, 59%)` | `#e5484d` | `oklch(62.56% .2277 23.03)` | `hsl(359, 90%, 71%)` | `#f87275` |
| `--ds-red-700` | `hsl(358, 75%, 59%)` | `#e5484d` | `oklch(62.56% .2234 23.03)` | `hsl(358, 75%, 59%)` | `#e5484d` |
| `--ds-red-800` | `hsl(358, 69%, 52%)` | `#d93036` | `oklch(58.01% .227 25.12)` | `hsl(358, 70%, 52%)` | `#da2f35` |
| `--ds-red-900` | `hsl(358, 100%, 69%)` | `#ff6166` | `oklch(69.96% .2136 22.03)` | `hsl(358, 66%, 48%)` | `#cb2a2f` |
| `--ds-red-1000` | `hsl(353, 90%, 96%)` | `#feecee` | `oklch(95.6% .0293 6.61)` | `hsl(355, 49%, 15%)` | `#391417` |
| `--ds-amber-100` | `hsl(35, 100%, 8%)` | `#291800` | `oklch(22.46% .0538 76.04)` | `hsl(39, 100%, 95%)` | `#fff6e5` |
| `--ds-amber-200` | `hsl(32, 100%, 10%)` | `#331b00` | `oklch(24.95% .0642 64.78)` | `hsl(44, 100%, 92%)` | `#fff4d6` |
| `--ds-amber-300` | `hsl(33, 100%, 15%)` | `#4c2a00` | `oklch(32.34% .0837 63.83)` | `hsl(43, 96%, 90%)` | `#fef0cd` |
| `--ds-amber-400` | `hsl(35, 100%, 17%)` | `#573300` | `oklch(35.53% .0903 66.2971)` | `hsl(42, 100%, 78%)` | `#ffdd8f` |
| `--ds-amber-500` | `hsl(35, 91%, 22%)` | `#6b4105` | `oklch(41.55% .1044 67.98)` | `hsl(38, 100%, 71%)` | `#ffc96b` |
| `--ds-amber-600` | `hsl(39, 85%, 49%)` | `#e79d13` | `oklch(75.04% .1737 74.49)` | `hsl(36, 90%, 62%)` | `#f5b047` |
| `--ds-amber-700` | `hsl(39, 100%, 57%)` | `#ffb224` | `oklch(81.87% .1969 76.46)` | `hsl(39, 100%, 57%)` | `#ffb224` |
| `--ds-amber-800` | `hsl(35, 100%, 52%)` | `#ff990a` | `oklch(77.21% .1991 64.28)` | `hsl(35, 100%, 52%)` | `#ff990a` |
| `--ds-amber-900` | `hsl(39, 90%, 50%)` | `#f2a20d` | `oklch(77.21% .1991 64.28)` | `hsl(30, 100%, 32%)` | `#a35200` |
| `--ds-amber-1000` | `hsl(40, 94%, 93%)` | `#fef3dc` | `oklch(96.7% .0418 84.59)` | `hsl(20, 79%, 17%)` | `#4e2009` |
| `--ds-green-100` | `hsl(136, 50%, 9%)` | `#0b2212` | `oklch(23.09% .0716 149.68)` | `hsl(120, 60%, 96%)` | `#effbef` |
| `--ds-green-200` | `hsl(137, 50%, 12%)` | `#0f2e18` | `oklch(27.12% .0895 150.09)` | `hsl(120, 60%, 95%)` | `#ebfaeb` |
| `--ds-green-300` | `hsl(136, 50%, 14%)` | `#12361b` | `oklch(29.84% .096 149.25)` | `hsl(120, 60%, 91%)` | `#daf6da` |
| `--ds-green-400` | `hsl(135, 70%, 16%)` | `#0c451b` | `oklch(34.39% .1039 147.78)` | `hsl(122, 60%, 86%)` | `#c6f1c7` |
| `--ds-green-500` | `hsl(135, 70%, 23%)` | `#126426` | `oklch(44.19% .1484 147.2)` | `hsl(124, 60%, 75%)` | `#99e69e` |
| `--ds-green-600` | `hsl(135, 70%, 34%)` | `#1a9338` | `oklch(58.11% .1815 146.55)` | `hsl(125, 60%, 64%)` | `#6cda75` |
| `--ds-green-700` | `hsl(131, 41%, 46%)` | `#45a557` | `oklch(64.58% .199 147.27)` | `hsl(131, 41%, 46%)` | `#45a557` |
| `--ds-green-800` | `hsl(132, 43%, 39%)` | `#398e4a` | `oklch(57.81% .1776 147.5)` | `hsl(132, 43%, 39%)` | `#398e4a` |
| `--ds-green-900` | `hsl(131, 43%, 57%)` | `#62c073` | `oklch(73.1% .2158 148.29)` | `hsl(133, 50%, 32%)` | `#297a3a` |
| `--ds-green-1000` | `hsl(136, 73%, 94%)` | `#e5fbea` | `oklch(96.76% .056 154.18)` | `hsl(128, 29%, 15%)` | `#1b311e` |
| `--ds-teal-100` | `hsl(169, 78%, 7%)` | `#04201b` | `oklch(22.1% .0544 178.74)` | `hsl(169, 70%, 96%)` | `#eefcf9` |
| `--ds-teal-200` | `hsl(170, 74%, 9%)` | `#062822` | `oklch(25.06% .062 178.76)` | `hsl(167, 70%, 94%)` | `#e5faf6` |
| `--ds-teal-300` | `hsl(171, 75%, 13%)` | `#083a33` | `oklch(31.5% .0767 180.99)` | `hsl(168, 70%, 90%)` | `#d4f7f0` |
| `--ds-teal-400` | `hsl(171, 85%, 13%)` | `#053d35` | `oklch(32.43% .0763 180.13)` | `hsl(170, 70%, 85%)` | `#bef4eb` |
| `--ds-teal-500` | `hsl(172, 85%, 20%)` | `#085e53` | `oklch(43.35% .1055 180.97)` | `hsl(170, 70%, 72%)` | `#86ead9` |
| `--ds-teal-600` | `hsl(172, 85%, 32%)` | `#0c9784` | `oklch(60.71% .1485 180.24)` | `hsl(170, 70%, 57%)` | `#45dec5` |
| `--ds-teal-700` | `hsl(173, 80%, 36%)` | `#12a594` | `oklch(64.92% .1403 181.95)` | `hsl(173, 80%, 36%)` | `#12a594` |
| `--ds-teal-800` | `hsl(173, 83%, 30%)` | `#0d8c7d` | `oklch(57.53% .1392 181.66)` | `hsl(173, 83%, 30%)` | `#0d8c7d` |
| `--ds-teal-900` | `hsl(174, 90%, 41%)` | `#0ac7b4` | `oklch(74.56% .1765 182.8)` | `hsl(174, 91%, 25%)` | `#067a6e` |
| `--ds-teal-1000` | `hsl(166, 71%, 93%)` | `#e0faf4` | `oklch(96.46% .056 180.29)` | `hsl(171, 80%, 13%)` | `#073c34` |
| `--ds-purple-100` | `hsl(283, 30%, 12%)` | `#231528` | `oklch(22.34% .0779 316.87)` | `hsl(276, 100%, 97%)` | `#f9f0ff` |
| `--ds-purple-200` | `hsl(281, 38%, 16%)` | `#2e1938` | `oklch(25.91% .0921 314.41)` | `hsl(277, 87%, 97%)` | `#f9f1fe` |
| `--ds-purple-300` | `hsl(279, 44%, 23%)` | `#422154` | `oklch(31.98% .1219 312.41)` | `hsl(274, 78%, 95%)` | `#f4e8fc` |
| `--ds-purple-400` | `hsl(277, 46%, 28%)` | `#4f2768` | `oklch(35.93% .1504 309.78)` | `hsl(276, 71%, 92%)` | `#eddcf9` |
| `--ds-purple-500` | `hsl(274, 49%, 35%)` | `#5f2e85` | `oklch(40.99% .1721 307.92)` | `hsl(274, 70%, 82%)` | `#d5b1f1` |
| `--ds-purple-600` | `hsl(272, 51%, 54%)` | `#8e4ec6` | `oklch(55.5% .2191 306.12)` | `hsl(273, 72%, 73%)` | `#bf89ec` |
| `--ds-purple-700` | `hsl(272, 51%, 54%)` | `#8e4ec6` | `oklch(55.5% .2186 306.12)` | `hsl(272, 51%, 54%)` | `#8e4ec6` |
| `--ds-purple-800` | `hsl(272, 47%, 45%)` | `#763da9` | `oklch(48.58% .2102 305.73)` | `hsl(272, 47%, 45%)` | `#763da9` |
| `--ds-purple-900` | `hsl(275, 80%, 71%)` | `#bf7af0` | `oklch(69.87% .2037 309.51)` | `hsl(274, 71%, 43%)` | `#7820bc` |
| `--ds-purple-1000` | `hsl(281, 73%, 96%)` | `#f8edfc` | `oklch(96.1% .0304 316.46)` | `hsl(276, 100%, 15%)` | `#2e004c` |
| `--ds-pink-100` | `hsl(335, 32%, 12%)` | `#28151d` | `oklch(22.67% .0628 354.73)` | `hsl(330, 100%, 96%)` | `#ffebf5` |
| `--ds-pink-200` | `hsl(335, 43%, 16%)` | `#3a1726` | `oklch(26.2% .0859 356.68)` | `hsl(340, 90%, 96%)` | `#feecf2` |
| `--ds-pink-300` | `hsl(335, 47%, 21%)` | `#4f1c31` | `oklch(31.15% .1067 355.93)` | `hsl(340, 82%, 94%)` | `#fce3ec` |
| `--ds-pink-400` | `hsl(335, 51%, 22%)` | `#551b33` | `oklch(32.13% .1174 356.71)` | `hsl(341, 76%, 91%)` | `#f9d7e2` |
| `--ds-pink-500` | `hsl(335, 57%, 27%)` | `#6c1e3e` | `oklch(37.01% .1453 358.39)` | `hsl(340, 75%, 84%)` | `#f5b8cc` |
| `--ds-pink-600` | `hsl(336, 75%, 40%)` | `#b31957` | `oklch(50.33% .2089 4.33)` | `hsl(341, 75%, 73%)` | `#ee87a7` |
| `--ds-pink-700` | `hsl(336, 80%, 58%)` | `#ea3e83` | `oklch(63.52% .2346 1.01)` | `hsl(336, 80%, 58%)` | `#ea3e83` |
| `--ds-pink-800` | `hsl(336, 74%, 51%)` | `#df2670` | `oklch(59.51% .2429 4.21)` | `hsl(336, 74%, 51%)` | `#df2670` |
| `--ds-pink-900` | `hsl(341, 90%, 67%)` | `#f75f8f` | `oklch(69.36% .2223 3.91)` | `hsl(336, 65%, 45%)` | `#bd2864` |
| `--ds-pink-1000` | `hsl(333, 90%, 96%)` | `#feecf4` | `oklch(95.74% .0326 350.08)` | `hsl(333, 74%, 15%)` | `#430a23` |

### Gray-alpha (8-digit hex in source; no HSL)

| Token | Dark (source) | Light (source) |
|---|---|---|
| `--ds-gray-alpha-100` | `#ffffff0f` | `#0000000d` |
| `--ds-gray-alpha-200` | `#ffffff17` | `#00000014` |
| `--ds-gray-alpha-300` | `#ffffff21` | `#0000001a` |
| `--ds-gray-alpha-400` | `#ffffff24` | `#00000014` |
| `--ds-gray-alpha-500` | `#ffffff3d` | `#00000036` |
| `--ds-gray-alpha-600` | `#ffffff82` | `#00000057` |
| `--ds-gray-alpha-700` | `#ffffff8a` | `#00000070` |
| `--ds-gray-alpha-800` | `#ffffff78` | `#00000082` |
| `--ds-gray-alpha-900` | `#ffffff9c` | `#000000b3` |
| `--ds-gray-alpha-1000` | `#ffffffeb` | `#000000e8` |

### Other dark-mode tokens (from [css])

| Token | Dark value | Light value | Notes |
|---|---|---|---|
| `--ds-focus-color` | `var(--ds-blue-900)` (= `#52a8ff`) | `var(--ds-blue-700)` | Color of the focus ring |
| `--ds-focus-ring` | `0 0 0 2px var(--ds-background-100), 0 0 0 4px var(--ds-focus-color)` | same | A 2px gap in the page color, then a 2px ring in focus blue |
| `--ds-focus-ring-outline` | `2px solid var(--ds-focus-color)` | same | Outline variant |
| `--ds-focus-border` | `0 0 0 1px var(--ds-gray-alpha-600), 0px 0px 0px 4px #ffffff3d` | `… 4px #00000029` | Input-style focus: neutral border plus a soft halo |
| `--ds-contrast-fg` | `#fff` (no dark override) | `#fff` | Text on solid colored fills (badges, error button) |
| `--ds-shadow-border-base` | `0 0 0 1px #ffffff25` | `0 0 0 1px #00000014` | Borders drawn as box-shadows |
| `--ds-shadow-border-inset` | `inset 0 0 0 1px #ffffff1a` | `inset 0 0 0 1px #00000014` | |
| `--ds-shadow-background-border` | `0 0 0 1px var(--ds-background-200)` | same | Outer 1px ring in background-200 |
| `--ds-shadow-small` | `0px 1px 2px #00000029` | `0px 2px 2px #0000000a` | |
| `--ds-shadow-medium` | `0px 2px 2px #00000052, 0px 8px 8px -8px #00000029` | `0px 2px 2px #0000000a, 0px 8px 8px -8px #0000000a` | |
| `--ds-shadow-large` | `0px 2px 2px #0000000a, 0px 8px 16px -4px #0000000a` | same | |
| `--ds-shadow-menu` | `var(--ds-shadow-border-base), 0px 1px 1px #00000005, 0px 4px 8px -4px #0000000a, 0px 16px 24px -8px #0000000f, var(--ds-shadow-background-border)` | same formula | Popovers, dropdowns |
| `--ds-shadow-modal` | `var(--ds-shadow-border-base), 0px 1px 1px #00000005, 0px 8px 16px -4px #0000000a, 0px 24px 32px -8px #0000000f, var(--ds-shadow-background-border)` | same formula | |
| `--ds-shadow-tooltip` | `var(--ds-shadow-border-base), 0px 1px 1px #00000005, 0px 4px 8px #0000000a, var(--ds-shadow-background-border)` | same formula | |
| `--ds-shadow-modal-elevated` | `0 0 0 1px var(--ds-gray-alpha-400), 0px 32px 72px -12px #0000000f, 0px 8px 32px -12px #00000014, 0px 8px 24px -12px #0000001f` | `0px 0px 0px 1px #00000014, …` | |
| `--geist-link-color` | `var(--ds-blue-900)` (= `#52a8ff`) | `var(--ds-blue-700)` | Legacy link token |
| `--geist-selection` / `--geist-selection-text-color` | `var(--ds-gray-1000)` / `var(--ds-gray-100)` | same | Text selection is inverted |
| `--geist-radius` / `--geist-marketing-radius` | `6px` / `8px` | same | |

Legacy `--geist-*` and `--accents-*` tokens are still used by some components, including StatusDot. Their dark values, from [css]:

- `--accents-1` through `--accents-8`: `#111`, `#333`, `#444`, `#666`, `#888`, `#999`, `#eaeaea`, `#fafafa`
- `--geist-foreground: #fff`, `--geist-background: #000`
- `--geist-error: red`, `--geist-error-light: #f33`, `--geist-error-dark: #e60000`
- `--geist-warning: #f5a623`, `--geist-cyan: #50e3c2`, `--geist-success: #0070f3`. These have no dark override, so they keep their `:root` values.

---

## 3. How Vercel uses color (usage rules)

### Overall stance

- "A high contrast, accessible color system." [intro]
- For brand artifacts, Vercel says to "design in monochrome. Use color only when it adds significant meaning to state, action, or data, and pair it with a non-color cue." It also hard-rejects decorative gradients, glows, and glass effects. [design.md] This guide covers marketing and report artifacts, not product UI, but the same restraint is visible across the Geist component docs.

### Buttons ([button] docs and the server-rendered markup on https://vercel.com/geist/button)

- **Default (primary):** `bg: var(--ds-gray-1000)` with `color: var(--ds-background-100)`. In dark mode that is `#ededed` with `#0a0a0a` text: a white button with black text on a black page. Hover in dark mode is `hsl(0,0%,80%)` (`#cccccc`); hover in light mode is `hsl(0,0%,22%)`. The docs say: "Default `Button` is primary."
- **Secondary:** `bg: var(--ds-background-100)`, `color: var(--ds-gray-1000)`, and a 1px border drawn as `box-shadow: 0 0 0 1px var(--ds-gray-400)`. Hover is `var(--ds-gray-200)` in dark mode and `var(--ds-gray-100)` in light mode.
- **Tertiary:** transparent background, gray-1000 text, no border. Hover is `var(--ds-gray-alpha-200)`.
- **Error:** `bg: var(--ds-red-800)`, `color: var(--ds-contrast-fg)` (#fff), hover `var(--ds-red-900)`. Active and focus-ring color is `#ffaba3` in dark mode (the `geist-new-error-fill` class in [css]).
- **Warning:** `bg: var(--ds-amber-800)`, `color: #0a0a0a`, hover `#d27504` (`geist-new-warning-fill`).
- **Disabled:** `bg: var(--ds-gray-100)`, `color: var(--ds-gray-700)`, border `var(--ds-gray-400)`.
- **Focus:** `box-shadow: var(--ds-focus-ring)`, which is a 2px background-100 gap and then a 2px `--ds-focus-color` ring (blue-900 in dark mode).
- **Sizes and radius:** small 32px, medium 36px (`--geist-space-medium`), large 40px. Small and medium use `rounded-md` (6px); large uses 8px. The `shape="rounded"` pill style is "often used on marketing pages."
- **Colored CTA example:** the doc's `CustomButton` example ("Upgrade to Pro") uses a `var(--ds-blue-700)` fill with `#fff` text and a `#0B7BFE` hover.

### Focus and inputs

- Buttons, links, and Notes use the blue focus ring described above (`--ds-focus-ring`, `--ds-focus-color` = blue-900 in dark mode). [css], [button], [note]
- **Inputs use a neutral focus style, not blue.** The input wrapper uses `box-shadow: 0 0 0 1px var(--ds-gray-alpha-400)` at rest and `gray-alpha-500` on hover. On focus it becomes `0 0 0 1px var(--ds-gray-alpha-600), 0 0 0 4px rgba(255,255,255,0.24)` in dark mode (`rgba(0,0,0,0.16)` in light). The wrapper radius is `rounded-md` (6px). [input page markup, matches `--ds-focus-border` in css]

### Links

- `--geist-link-color` is blue-900 (`#52a8ff`) in dark mode and blue-700 in light mode. [css]
- Inside Notes, links take the Note's 1000 step, are `font-medium`, and underline on hover. [note markup]

### Success, error, warning, info

| Meaning | Vercel's mapping | Source |
|---|---|---|
| Healthy | `green` badge | [badge]: "Map meaning to color: `green` for healthy, `red` for error, `amber` for warning, `blue` for informational or production, `gray` for neutral." |
| Error | `red` | [badge], [note] (`error` = "a problem the user must fix") |
| Warning | `amber` | [badge], [note] (`warning` = "a consequence to acknowledge") |
| Info / production | `blue` | [badge] |
| "Success" Note | **blue** scale: `border-blue-400 text-blue-900`; fill variant `bg-blue-200 border-blue-100 text-blue-900` | [note markup] |
| Legacy success token | `--geist-success: #0070f3` (blue) | [css] |
| Neutral | `gray`; Secondary Note is `border-gray-alpha-400 text-gray-alpha-900` | [badge], [note] |

Note variants, from the rendered markup on https://vercel.com/geist/note:

- **Default:** `border-gray-400 text-gray-900`
- **Outline variants:** `border-<color>-400 text-<color>-900`
- **Fill variants:** `bg-<color>-200 border-<color>-100 text-<color>-900`
- **Color by variant:** Success uses blue, Error uses red, Warning uses amber, Violet uses purple, and Cyan uses teal.
- **Inline code inside a Note:** `bg-<color>-300 border-<color>-400 text-<color>-1000`
- **Radius:** `rounded-md` (6px), or 10px when the Note contains an action.
- The Note docs state: "No `variant="info"` exists."

### Status dots ([status-dot] page markup)

| State | Class on the dot | Dark-mode value |
|---|---|---|
| `READY` | `bg-[var(--geist-cyan)]` | `#50e3c2` (**cyan/teal, not green**) |
| `BUILDING` | `bg-[var(--geist-warning)]` | `#f5a623` (amber) |
| `ERROR` | `bg-[var(--geist-error)]` | `red` (= `#ff0000`; light mode uses `#e00`) |
| `QUEUED` | `bg-[var(--accents-2)]` | `#333` |
| `CANCELED` | `bg-[var(--accents-2)]` | `#333` |
| `DELETED` | listed as a valid `state` in the docs but not rendered in the demo | **UNVERIFIED** |

- The dot is `size-2.5` (10px) and `rounded-full`. Its optional label is `text-label-14` and sentence-cased.
- "The dot animates while `BUILDING` or `QUEUED`." It is for the deployment lifecycle only; other statuses should use a Badge.

### Badges ([badge] page markup)

- **Shape:** always `rounded-full` (pill), `font-medium`, `tabular-nums`. Medium is `h-6` with 12px text, small is `h-5` with 11px text, and large is `h-8`.
- **Solid variants** use `text-(--ds-contrast-fg)` (#fff) unless noted:

| Variant | Light bg | Dark bg |
|---|---|---|
| gray | gray-900 | **gray-500** |
| blue | blue-800 | blue-800 (no dark override) |
| green | green-900 | **green-600** |
| red | red-900 | **red-800** |
| amber | amber-700 with **black** text | same |
| teal | teal-900 | **teal-600** |
| purple | purple-900 | **purple-500** |
| pink | pink-900 | **pink-600** |
| inverted | gray-1000 with gray-100 text | same |

- **Subtle variants** (`contrast="low"`):
  - Text is `<color>-900` (gray-subtle uses `gray-1000`; this was not checked against the gray-subtle class string).
  - The background is a `::before` pseudo-element tinted with `oklch(from color-mix(in oklch, var(--ds-<color>-200), var(--ds-<color>-700) 0%) 0.27 calc(c*1.3) h)` and `mix-blend-mode: screen` in dark mode. In light mode it uses lightness `0.94` with `multiply`. Pink and teal use step 300 instead of 200.
  - **Simple approximation (my suggestion, not Vercel's):** use `bg: <color>-200`, `text: <color>-900`.
- **Special variants:** `trial` uses the gradient `linear-gradient(135deg, rgb(0,112,243), rgb(248,28,229))` and `turbo` uses `linear-gradient(135deg, rgb(255,30,86), rgb(0,150,255))`, both with white text.

### Radius scale

| Use | Radius | Source |
|---|---|---|
| Tailwind `rounded-xs` / `rounded-sm` | 2px / 4px | [css] |
| `rounded-md`: buttons (small, medium), inputs, Notes, `material-base`, `material-small`, `material-tooltip`, `--geist-radius` | **6px** | [css], [materials] |
| `rounded-lg`: large button, `--geist-marketing-radius` | 8px | [css] |
| `rounded-xl` | 12px | [css] |
| `material-medium`, `material-large`, `material-menu`, `material-modal` | **12px** | [materials], [css] |
| `rounded-2xl`, `material-fullscreen` | 16px | [materials], [css] |
| Badges, status dots, round buttons | full | [badge], [status-dot] |

Docs-page example containers use `rounded-lg border border-gray-alpha-400 bg-background-100`, with a footer strip in `bg-background-200 border-t border-gray-400`. [status-dot page markup]

### Materials and shadows in dark mode ([materials], [css])

- Every material class sets `background-color: var(--ds-background-100)` and uses a **shadow-border**: a 1px `#ffffff25` ring plus an outer 1px background-200 ring. Elevation in dark mode comes mostly from this hairline; the drop-shadow alphas are tiny.
- **Surface materials** (on the page):
  - `material-base`: 6px radius, `--ds-shadow-border`
  - `material-small`: 6px, `--ds-shadow-border-small`
  - `material-medium`: 12px, `--ds-shadow-border-medium`
  - `material-large`: 12px, `--ds-shadow-border-large`
- **Floating materials** (above the page):
  - `material-tooltip`: 6px, the only floating element with a triangular stem
  - `material-menu`: 12px
  - `material-modal`: 12px
  - `material-fullscreen`: 16px

## 4. Typography (brief)

- Geist Sans is used for UI. Geist Mono is used for code, commands, paths, timestamps, and short identifiers. Set only the identifier in Mono, not the whole sentence or table. [design.md], [typography]
- Type is applied through utility classes such as `text-label-14` ("most common text style of all, used in many menus"), `text-copy-14` ("most commonly used text style"), `text-label-13-mono`, and `text-heading-*`. [typography]
- Color pairing: primary text is gray-1000 and secondary text is gray-900. The docs pages style list text as `text-gray-900` with `<strong>` in `text-gray-1000`. [colors], [status-dot page markup]
- Font repo: https://github.com/vercel/geist-font. It describes Geist Sans as Swiss-inspired and Geist Mono as its monospaced partner for code; Geist Serif and Geist Pixel also exist.

---

## 5. Suggested mapping to shadcn tokens (RECOMMENDATION, not Vercel's)

> This section is **my recommendation** for a Tailwind v4 + shadcn dark theme. Vercel does not publish a shadcn mapping. For comparison, Vercel's own `vercel/ai-chatbot` template (https://github.com/vercel/ai-chatbot/blob/main/app/globals.css) does **not** use Geist tokens. Its `.dark` block uses its own neutral oklch values (for example `--background: oklch(0.195 0 0)`, `--primary: oklch(0.94 0 0)`), so it is not a source for Geist colors.

Hex values are the computed sRGB values from section 2. To get Vercel's P3 rendering for the accents, use the oklch column instead. One approach is to define the `--ds-*` scale verbatim and point the shadcn variables at it:

```css
.dark {
  /* Geist primitives (verbatim from vercel.com CSS, dark) */
  --ds-background-100: hsl(0 0% 4%);   /* #0a0a0a */
  --ds-background-200: hsl(0 0% 0%);   /* #000000 */
  --ds-gray-100: hsl(0 0% 10%);  --ds-gray-200: hsl(0 0% 12%);  --ds-gray-300: hsl(0 0% 16%);
  --ds-gray-400: hsl(0 0% 18%);  --ds-gray-500: hsl(0 0% 27%);  --ds-gray-600: hsl(0 0% 53%);
  --ds-gray-700: hsl(0 0% 56%);  --ds-gray-800: hsl(0 0% 49%);  --ds-gray-900: hsl(0 0% 63%);
  --ds-gray-1000: hsl(0 0% 93%);
  /* …plus gray-alpha and accent scales from the table above… */

  /* shadcn mapping (recommendation) */
  --background: var(--ds-background-100);            /* #0a0a0a  page + default surfaces */
  --foreground: var(--ds-gray-1000);                  /* #ededed */
  --card: var(--ds-background-100);                   /* #0a0a0a  cards separated by border, not fill */
  --card-foreground: var(--ds-gray-1000);
  --popover: var(--ds-background-100);                /* #0a0a0a  + shadow-menu (see below) */
  --popover-foreground: var(--ds-gray-1000);
  --primary: var(--ds-gray-1000);                     /* #ededed  white primary button */
  --primary-foreground: var(--ds-background-100);     /* #0a0a0a */
  --secondary: var(--ds-gray-100);                    /* #1a1a1a */
  --secondary-foreground: var(--ds-gray-1000);
  --muted: var(--ds-gray-100);                        /* #1a1a1a */
  --muted-foreground: var(--ds-gray-900);             /* #a1a1a1 */
  --accent: var(--ds-gray-100);                       /* #1a1a1a  hover on bg-100 per colors doc */
  --accent-foreground: var(--ds-gray-1000);
  --destructive: var(--ds-red-800);                   /* #d93036  error button fill */
  --border: var(--ds-gray-400);                       /* #2e2e2e  solid by default */
  --input: var(--ds-gray-alpha-400);                  /* #ffffff24  input edge */
  --ring: var(--ds-blue-900);                         /* #52a8ff  = --ds-focus-color (dark) */
  --radius: 0.375rem;                                 /* 6px (rounded-md) */

  --chart-1: var(--ds-blue-700);    /* #0072f5 */
  --chart-2: var(--ds-teal-700);    /* #12a594 */
  --chart-3: var(--ds-purple-700);  /* #8e4ec6 */
  --chart-4: var(--ds-amber-700);   /* #ffb224 */
  --chart-5: var(--ds-pink-700);    /* #ea3e83 */

  --sidebar: var(--ds-background-200);                /* #000000 */
  --sidebar-foreground: var(--ds-gray-900);           /* #a1a1a1  inactive nav */
  --sidebar-primary: var(--ds-gray-1000);             /* #ededed */
  --sidebar-primary-foreground: var(--ds-background-100);
  --sidebar-accent: var(--ds-gray-alpha-100);         /* #ffffff0f hover/active nav row */
  --sidebar-accent-foreground: var(--ds-gray-1000);
  --sidebar-border: var(--ds-gray-400);               /* #2e2e2e */
  --sidebar-ring: var(--ds-blue-900);

  /* extra semantic tokens (recommendation) */
  --success: var(--ds-green-700);            /* #45a557 solid; green = "healthy" per Badge docs */
  --success-foreground: #fff;
  --success-text: var(--ds-green-900);       /* #62c073 */
  --success-subtle: var(--ds-green-200);     /* #0f2e18 */
  --warning: var(--ds-amber-800);            /* #ff990a solid (warning button fill) */
  --warning-foreground: #0a0a0a;
  --warning-text: var(--ds-amber-900);       /* #f2a20d */
  --warning-subtle: var(--ds-amber-200);     /* #331b00 */
  --info: var(--ds-blue-700);                /* #0072f5 */
  --info-foreground: #fff;
  --info-text: var(--ds-blue-900);           /* #52a8ff */
  --info-subtle: var(--ds-blue-200);         /* #10233d */
  --destructive-text: var(--ds-red-900);     /* #ff6166 */
  --destructive-subtle: var(--ds-red-200);   /* #3c1618 */
  --status-ready: #50e3c2;     /* --geist-cyan  */
  --status-building: #f5a623;  /* --geist-warning */
  --status-error: #ff0000;     /* --geist-error (dark = red) */
  --status-queued: #333333;    /* --accents-2 (dark) */
}
```

Notes on this mapping:

1. **Background choice.** Geist says Background 1 (`#0a0a0a`) is the default and Background 2 (`#000`) should be used sparingly. I put `#0a0a0a` on the page and on cards, with cards separated by a gray-400 or gray-alpha-400 border. An equally plausible alternative is a `#000` page with `#0a0a0a` cards for a slight lift. I could not see the logged-in dashboard to tell which one Vercel uses (see "Not verified").
2. **Secondary button.** shadcn's `secondary` is a filled button, but Geist's secondary button is a background-100 fill with a gray-400 border that hovers to gray-200. For an exact match, restyle the shadcn `secondary` (or `outline`) variant: `bg-background shadow-[0_0_0_1px_var(--ds-gray-400)] hover:bg-[var(--ds-gray-200)]`.
3. **Focus.** shadcn uses one `--ring` for everything. Geist uses a blue ring with a 2px gap for buttons and links, and a neutral gray-alpha-600 border plus a white 24% halo for inputs. For buttons, use `focus-visible:ring-2 ring-offset-2 ring-offset-background ring-ring`. For inputs, override with the `--ds-focus-border` shadow.
4. **Popover and dialog shadows.** Use `shadow-[var(--ds-shadow-menu)]` with a 12px radius instead of a heavy drop-shadow.
5. **"Success" color.** Vercel uses both blue (legacy `--geist-success`, the Success Note) and green (the Badge "healthy" rule). I chose green for `--success`; if you want to match the Note component instead, point it at blue.
6. **Charts.** The chart colors are my own picks (step 700 of distinct hues), not a palette Vercel publishes for product charts.

---

## Not verified / caveats

- **The logged-in vercel.com dashboard was not inspected** because it requires authentication. Page background (100 vs 200), sidebar colors, table row hover, and nav active-state colors are inferred from Geist docs and components. They are **UNVERIFIED** against the live dashboard.
- **Product chart palette: UNVERIFIED.** I found no Geist product chart color page (`/geist/charts.md` returns 404). The brand-artifact stylesheet [vbg] defines `--vbg-chart-1` through `--vbg-chart-6` as gray-1000, gray-900, gray-800, repeated (monochrome). That applies to reports and marketing, not product UI.
- **`DELETED` status-dot color: UNVERIFIED.** It is a valid state in the docs but was not rendered in the demo.
- **The CSS bundle URL is content-hashed** and will change. Values were captured 2026-12-02.
- **Hex values are computed** from the source HSL by an sRGB conversion script. The source itself publishes HSL triplets, gray-alpha as 8-digit hex, and oklch for P3.
- **Conflict between the brand-artifact foundation and product UI.** In [design.md] and [vbg], dark mode uses background `#000000` / `oklch(0 0 0)` with background-200 `oklch(0.027 0 0)`, primary text `#EDEDED`, secondary `#A1A1A1`, hairline `#2E2E2E`, and success `green-900`. The product Geist CSS [css] uses background-100 `#0a0a0a` and background-200 `#000`. I left this unresolved: the product values are recorded above, and [design.md] itself says it is not for product UI.
- **The gray-subtle badge text color** (`gray-1000`) was not confirmed against the gray-subtle class string; the other subtle variants were confirmed as `<color>-900`.

## Sources

- Geist Colors: https://vercel.com/geist/colors (Markdown: https://vercel.com/geist/colors.md)
- Geist Introduction: https://vercel.com/geist/introduction
- Geist Materials: https://vercel.com/geist/materials
- Geist Button: https://vercel.com/geist/button (docs plus rendered markup)
- Geist Badge: https://vercel.com/geist/badge (docs plus rendered markup)
- Geist Status Dot: https://vercel.com/geist/status-dot (docs plus rendered markup)
- Geist Note: https://vercel.com/geist/note (docs plus rendered markup)
- Geist Input: https://vercel.com/geist/input (rendered markup for focus and border)
- Geist Typography: https://vercel.com/geist/typography
- Geist Gauge: https://vercel.com/geist/gauge.md (checked for chart colors; only an example pink scale)
- Global Geist stylesheet loaded by the pages above (2026-12-02): https://vercel.com/vc-ap-b3331f/_next/static/immutable/chunks/0x3f4asy1it02.css
- Vercel brand-artifact guide: https://vercel.com/design.md
- Vercel brand-artifact stylesheet: https://vercel.com/geist/vercel-brand.css
- Geist font repo: https://github.com/vercel/geist-font
- Vercel AI Chatbot template (checked; does not encode Geist colors): https://github.com/vercel/ai-chatbot/blob/main/app/globals.css
