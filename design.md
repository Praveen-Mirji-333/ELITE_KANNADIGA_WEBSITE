# Reusable Design System

Extracted from the current public website in `rahulmirji.com`. Copy this document into another project to reuse its visual character while replacing the identity, content, and features.

**Design in one sentence:** an editorial layout with oversized typography, an open white canvas, sharp geometry, and restrained red and cobalt accents.

**Scope:** the public website. Private admin authentication, editors, and AI assistant interfaces have separate treatments; their rounded panels and effects are not part of this public design system.

**Source of truth:** current CSS, font configuration, and components. This replaces the older yellow-based specification and original reference-site measurements. Yellow is no longer a current token. A local browser preview was attempted, but database authentication prevented rendering; this document does not claim a fresh visual or responsive audit.

## 1. Design principles

1. **Let typography lead.** Oversized headings give the page personality. Size, weight, and alignment establish hierarchy before decoration.
2. **Keep the canvas quiet.** Most surfaces are white and most text is black. Color emphasizes selected words, blocks, and states.
3. **Use sharp geometry.** Public cards, buttons, inputs, badges, and images have square corners. Thin borders and solid fills define structure.
4. **Create breathing room.** Related elements sit close together; sections have generous separation. Repeated spacing makes the page feel organized.
5. **Align everything deliberately.** Headings, dividers, grids, and text share container edges. Asymmetric columns create interest without losing order.
6. **Give each accent a job.** Red is the primary brand accent, cobalt is secondary, and black anchors text and actions.
7. **Choose the right content structure.** Use open lists, reading columns, or grids according to the content. A card is useful only when it improves grouping.
8. **Keep feedback clear and quiet.** Hover, focus, loading, and confirmation states should help the visitor understand what happened.

### Why the site looks clean

The effect comes from a small palette, one main type family, strong heading contrast, consistent gutters, generous whitespace, and few competing surfaces. Signature details repeat: one colored heading word, small square markers, black rules, rectangular buttons, and occasional solid accent blocks.

Preserve this visual grammar when reusing the design. The new project does not need the same portrait, name, navigation, social platforms, or section order.

## 2. Colors: primary, secondary, and neutrals

**Primary brand accent:** red. **Secondary brand accent:** cobalt. **Primary action color:** black. Brand emphasis and action hierarchy are separate roles.

### Core palette

| Role | Source token | Value | Use |
|---|---|---|---|
| Primary brand accent | `brand-red` | `#ED1C24` | Logo detail, current navigation, highlighted title words, category hover, quote block |
| Secondary brand accent | `cobalt` | `#2B59FF` | Heading highlights, lead project tile, editorial links, badges, confirmation states |
| Primary text and action | `ink` | `#000000` | Main text, primary buttons, strong borders, markers, photo frame |
| Page background | `paper` | `#FFFFFF` | Canvas, header, default cards, reversed text |
| Quiet surface | `surface` | `#F8F8F8` | Code blocks, supporting panels, subtle hover fills |
| Secondary text | `muted` | `#4E4E4E` | Descriptions, dates, handles, supporting metadata |

### Supporting neutral tokens

| Token | Value | Use |
|---|---|---|
| `rule` | `#DADADA` | List dividers, light card borders |
| `rule-nav` | `#BEBEBE` | Desktop navigation borders |
| `rule-box` | `#E2DBDB` | Contact form frame |
| `rule-footer-top` | `#B9B9B9` | Available footer token; the current footer starts with a color strip |
| `rule-footer-col` | `#707070` | Footer column divider |
| `rule-copy` | `#727272` | Copyright separator |
| `input-border` | `#5F5F5F` | Input outlines |
| `placeholder` | `#9CA3AF` | Existing placeholder treatment |
| `frame` | `#4B5563` | Available supporting frame color |

### Color rules

- Keep ordinary sections white. Reserve saturated fills for a few important blocks.
- Highlight one word or short phrase in a large heading. Keep the remaining words black.
- Alternate red and cobalt when it creates rhythm. This is not mandatory; adjacent sections can both use cobalt.
- Use black for primary actions and selected filter chips. Use red for current navigation and cobalt for informational or confirmation emphasis.
- Allowed reusable accents are red, cobalt, and black. Do not restore the removed yellow token.
- Avoid decorative gradients, pastel section backgrounds, translucent panels, and multicolor text in the core interface.
- Official social branding is an exception: profile banners may use platform colors or a platform gradient.
- Photos, screenshots, and illustrations may contain other colors. The palette governs the surrounding interface.

### Contrast when reusing the palette

These ratios are calculated from solid colors without transparency.

| Pair | Contrast | Guidance |
|---|---|---|
| Black / white | `21.00:1` | Default text and primary action pairing |
| Cobalt / white | `5.28:1` | Suitable for small links and reversed body text |
| Muted grey / white | `8.32:1` | Suitable for supporting text |
| Brand red / white | `4.38:1` | Use for large text or decoration; below a `4.5:1` normal-text target |
| Placeholder grey / white | `2.54:1` | Do not use for essential instructions or labels; darken placeholders when needed |

The source contains small red navigation labels and a red button variant. Preserve the brand color, but prefer black or cobalt for small essential text in a new project. Light divider colors are decorative; do not rely on them alone to identify interactive controls.

## 3. Typography

### Font families

**Reddit Sans** is the main family for headings, paragraphs, navigation, buttons, forms, and metadata. One family across these roles creates continuity.

**Anton**, weight `400`, is the condensed display accent. Use it for short monograms, milestone badges, platform banner names, and fallback project-cover lettering. Do not use it for paragraphs or normal navigation.

The source loads both through `next/font/google`, using the Latin subset and `display: "swap"`. Reddit Sans supplies `--font-reddit`; Anton supplies `--font-anton`. CSS exposes these as `--font-sans` and `--font-display`.

In another framework, load the same families through its font pipeline or local font files. Declaring font names in CSS does not load the fonts.

### Type scale

Sizes are CSS pixels. `20 / 30` means a `20px` font size and `30px` line height. Unitless values such as `0.95` are line-height multipliers.

| Role | Size / line height | Weight | Treatment |
|---|---|---|---|
| Hero name | `clamp(36px, calc((100vw - 32px) / 6.4), 96px)` / `0.95` | `800` | Tight tracking; one red word |
| Section heading | `40 / 44`; at 768px: `64 / 68`; at 1024px: `80 / 84` | `800` | Left aligned; `-0.025em` tracking |
| Listing page title | `clamp(25.3px, 7.1875vw, 74.75px)` / `0.95` | `800` | Centered; tight tracking |
| Article title | `clamp(36px, 6vw, 72px)` / `1.06` | `800` | Centered; tight tracking |
| Featured project title | `clamp(32px, 3vw, 44px)` / `1.05` | `750` | `-0.045em` tracking |
| Lead project title | `clamp(52px, 6.3vw, 92px)` / `0.98` | `750` | White on cobalt |
| Quote block | `28 / 32`; at 1024px: `38 / 44` | `800` | White on red; tight tracking |
| Hero positioning | `24 / 36`; at 640px: `28 / 36` | `700` | Short description |
| Column or project-card title | `28 / 32` | `600` | Normal tracking |
| Smaller card title | `22 / 28` to `24 / 32` | `700` | Compact hierarchy |
| Lead paragraph | `20 / 30` | `400` | Comfortable reading rhythm |
| Article paragraph | `20 / 32` | `400` | More leading for long reading |
| Base body | `16 / 24` | `400` | Default text |
| Card body and metadata | `16 / 22` | `300–600` | Weight distinguishes descriptions from labels |
| Desktop navigation | `16px`; at 1280px: `17px` | `600`; selected `700` | Single line |
| Shared button label | `18 / 24` | `700` | Clear action wording |
| Supporting text | `14 / 21` | `400–600` | Muted when secondary |
| Compact uppercase label | `12–13px` | `600–700` | Increased tracking; use sparingly |

### Type rules

- Use size and weight before introducing another font or color.
- Keep large headings compact with tight leading and slightly negative tracking.
- Keep paragraph tracking normal and line height comfortable.
- Prefer sentence case. Reserve uppercase for short labels and categories.
- Break long headings intentionally and check the wording on mobile.
- Retune the hero formula for a different name or headline; its current width calculation is content-specific.
- Lead paragraphs often use `480–640px` maximum widths; page introductions use up to `760px`. Do not stretch short text across the entire container.
- Reserve monospace for code and technical values.

## 4. Layout and spacing

### Container

Use a centered container with `width: 100%`, `max-width: 1280px`, and `16px` horizontal gutters. Device safe-area insets replace the gutters when larger. The maximum usable content width is `1248px`.

Align headings, rules, grids, and text blocks to the same container edges. The article header has a `960px` inner maximum; article covers and body use `1040px`. The footer uses a `1248px` outer maximum and removes its internal gutters from 1280px.

### Spacing vocabulary

The site mostly uses multiples of `4px`, plus a deliberate `50px` desktop column gap. These roles are inferred from repeated classes; the repository does not export this as a spacing-token file.

| Value | Typical role |
|---|---|
| `4–8px` | Label details, icon gaps, compact tags |
| `12px` | Input padding, small control gaps, square-marker offset |
| `16px` | Page gutters, form padding, tight grid gaps |
| `20–24px` | Card padding, content groups, row padding |
| `32px` | Standard card-grid gap, panel separation |
| `40px` | Stacked layout gap, hero action separation |
| `48px` | Heading-to-content separation, grid row gaps |
| `50px` | Major desktop column gap |
| `64px` | Listing section padding, larger heading separation |
| `80px` | Home section padding on each side, footer top separation |

Keep space inside a group smaller than space between groups. Use the same few distances consistently.

### Layout patterns

| Pattern | Desktop layout | Narrow-screen behavior |
|---|---|---|
| Hero | Text `2fr`, image `1fr`; `50px` gap | Stack text before image |
| About preview | Quote `1fr`, description `2fr`; `50px` gap | Stack quote before description |
| Contact | Details `1.66fr`, form `1fr`; `50px` gap | Stack details before form |
| Community and milestones | Intro `1.3fr`, list `1fr`; `50px` gap | Stack intro before list |
| Capabilities | Four columns from 1024px | One column, two from 768px |
| Standard projects | Three columns from 1024px | One column, two from 768px |
| Social profiles | Three columns from 1280px | One column, two from 768px |
| Featured project mosaic | Three-column grid; lead spans two columns and two rows | One column; two from 768px |

Use `minmax(0, 1fr)` in flexible grids and `min-width: 0` on their children. Let filters, action groups, and metadata wrap. Avoid fixed card heights unless the content requires them.

### Responsive breakpoints

| Breakpoint | Minimum width | Role |
|---|---|---|
| Base | Below `640px` | Stacked layout, compact header, full-width hero actions |
| `sm` | `640px` | Inline actions when space allows; text contact button |
| `md` | `768px` | Two-column grids; larger section headings |
| `lg` | `1024px` | Desktop header, asymmetric sections, full heading scale |
| `xl` | `1280px` | Three-column profiles; wider navigation gaps |
| `2xl` | `1536px` | Additional navigation spacing; container remains capped |

For another project, inspect at `320`, `375`, `768`, `1024`, `1280`, and `1440px`. Check long titles, focus outlines, image frames, and control wrapping. The existing `overflow-x: clip` on the body is a final safety net, not a substitute for fixing overflow.

## 5. Geometry, borders, and depth

| Element | Treatment |
|---|---|
| Public corner radius | `0` |
| Standard border | `1px solid`, black for strong grouping or `rule` for quieter grouping |
| Chapter divider | `2px solid #000000` |
| Accent rule | `4px`, solid red, cobalt, or black |
| Input outline | Existing: `0.5px solid #5F5F5F`; use `1px` in a new project if needed for consistent rendering |
| Default card shadow | None |
| Hero frame | `8px 8px 0 0 #000000`; from 768px: `12px 12px 0 0 #000000` |
| Navigation dropdown | Hard `4px 4px 0 0 #000000` shadow |
| Social profile hover | Hard `8px 8px 0 0` shadow in the platform color |

Offset shadows have no blur and appear only on selected components. Avoid adding depth to every card.

## 6. Component recipes

### Buttons and filters

Shared action buttons use `47px` height, `24px` horizontal padding, a `1px` black border, Reddit Sans `18 / 24`, and weight `700`.

| Variant | Default | Hover |
|---|---|---|
| Primary | Black fill, white text | White fill, black text |
| Secondary | White fill, black text | Black at 5% over white, black text |
| Brand variant in source | Red fill, white text | White fill, red text |

Use the red variant only when its text size or adjusted pairing meets the project's contrast target. Hero actions fill the available width on narrow screens and sit inline from 640px. Selected filter chips use black with white text; unselected chips are white with a black border.

For reuse, aim for at least `44px` hit areas in both dimensions where appropriate. The source includes smaller exceptions: `40–43px` controls and a `32px` compact desktop mail button. Do not copy these as a universal sizing rule.

### Category markers and icons

- Place an `8px` or `10px` solid square before a category label, separated by `12px`.
- Align the square with the first line when a label wraps.
- Use black, red, or cobalt; category squares turn red on hover.
- Use simple line icons with approximately `2px` strokes, usually `16–24px` in size.
- Use official social logos to identify platforms. Hide decorative icons from assistive technology.
- Avoid extra circles and containers around every small icon.

### Header and navigation

- Fixed white header, currently `z-index: 99`.
- Below 1024px: one `64px` bar with monogram and contact/menu controls.
- Desktop: `72px` brand row above a `48px` navigation row, with neutral top and bottom rules.
- Desktop labels are `16px`, increasing to `17px` at 1280px. Gaps progress through `28px`, `36px`, and `40px`.
- Current-page text is red and bolder. There is no yellow active-navigation block.
- After `100px` of scroll, the brand row slides up by `72px`; a compact monogram and mail action appear in the navigation row.
- Main content uses `88px` top padding on mobile and `160px` on desktop to clear the fixed header with breathing room.
- Mobile menu fills the screen below the bar, with `28 / 32` links and thin row dividers.
- Preserve Escape-to-close, scroll locking, and current-page semantics. For reuse, verify focus management and dropdown operation with keyboard and touch; hover-only disclosure is insufficient.

### Hero and imagery

- Order content as headline, positioning, introduction, supporting line, actions, and social links.
- Bottom-align the text block with the portrait on desktop.
- Use a real photo with `object-fit: cover`, keeping the subject visible.
- Current portrait ratios: `4:5` on mobile, `4:3` from 768px, and `4:5` again from 1024px.
- The image wrapper has a `480px` maximum on small screens. From 768px it is `93%` wide and right-aligned.
- Reserve `8px` or `12px` for the hard black offset frame so it fits inside the layout.
- If an image is unavailable, use an honest typographic block. Do not invent a personal photo or product screenshot.

### Cards, tiles, and lists

| Component | Recipe |
|---|---|
| Standard project card | Square cover, category, `28 / 32` title, short summary, status, optional muted stack. Outer card border is unnecessary. |
| Featured project tile | Thin grey border, fluid `20–32px` padding, category marker, tightly tracked title, description, optional metrics. Border turns black on hover. |
| Lead project tile | Cobalt fill, white text, fluid `24–48px` padding, oversized title and metrics, white dividers at 50% opacity. Arrow reverses to white on hover. |
| Home article card | Black top rule, optional `1200:630` cover, date/read time, bold title, short description. Three columns from 768px. |
| Resource card | Black border, optional `4:3` image, `24px` padding, category, title, description, bottom action. Let the body grow to align actions. |
| Social profile card | Black border, `80px` banner, `104px` square portrait overlapping by `21px`, stats, full-width `44px` action. Name aligns with portrait's bottom edge. |
| Milestone row | `88px` square Anton badge next to title and description; the About page uses `72px` badges. |
| Plain list | Thin row dividers, clear title, generous row padding. Avoid nesting each row inside another card. |

Use real screenshots when available. Otherwise, project covers can be flat red, cobalt, or black blocks with white Anton lettering. Keep image ratios consistent within a group.

### Forms and feedback

- Contact form frame: `1px solid #E2DBDB`, `16px` padding, white background.
- Labels: `16 / 22`, weight `600`, above their controls.
- Inputs: `12px` padding, `16 / 22`, weight `500`, white fill, square corners.
- Field gap: `16px`; title-to-fields separation: `24px`.
- Keep visible labels. Placeholders are supplementary.
- While sending, prevent repeat submission and show both a spinner and a text status.
- Errors use a red left rule and concrete text. Success uses cobalt, a check icon, and explicit confirmation.
- Preserve useful focus placement and announced updates. Never rely on color alone to explain status.
- For additional product states, reuse the border, icon, and text vocabulary rather than adding colors for decoration.

### Reading pages

- Center the article title and introduction, then left-align the reading content.
- Body paragraphs use `20 / 32` with `24px` vertical separation.
- H2: `32 / 38`, increasing to `38 / 44` from 768px, weight `800`, `64px` top space.
- H3: `24 / 30`, weight `700`, `40px` top space.
- Quotes: `4px` red left rule, `24px` left padding, `24 / 34` semibold text.
- Inline editorial links are cobalt and semibold.
- Code blocks use a light neutral fill, black border, and internal horizontal overflow.
- Use square bullets for unordered lists and monospace for code.

### Footer

Start with an `8px` strip of four equal segments: red, cobalt, black, cobalt. Desktop uses four link columns across the left two-thirds and a concise collaboration block on the right third. Separate them with a `1px #707070` vertical rule.

Use `20 / 30` semibold group headings and `16 / 22` links. Stack the collaboration block below the links on smaller screens. End with centered utility links and copyright beneath a `#727272` rule.

## 7. Motion and interaction

Motion should feel like content being set into place. It supports reading order and never becomes the main event.

| Role | Existing treatment |
|---|---|
| Main easing | `cubic-bezier(0.22, 1, 0.36, 1)` |
| Button and category feedback | Usually `180ms`; navigation also uses `150–300ms` |
| Header collapse | `500ms`, `cubic-bezier(0.4, 0, 0.2, 1)` |
| Hero supporting content | Fade and rise `20px` over `800ms` |
| Hero photo | `900ms` entry, `150ms` delay; frame starts at `750ms` |
| Title entry | Words rise `115%` through a mask over `1100ms` |
| Scroll block entry | Rise `32px`; opacity `800ms`, transform `1000ms` |
| Rules and block reveals | `1100ms` draw or wipe |
| Stagger | `90ms` slots; base slot capped at four; child offsets may add delay |

- Use transform, opacity, and restrained masks for reveals. The hero frame has a specific shadow animation.
- Avoid bounce, spinning decoration, parallax, and continuous background motion in the core public style.
- Scroll reveals replay on entry from either direction and reset only when fully offscreen.
- Content must remain visible without JavaScript, in print, with reduced motion, and when the reveal runtime fails.
- The existing early script removes hidden start states after four seconds if the reveal runtime has not started.
- Respect `prefers-reduced-motion`; remove reveal travel, smooth scrolling, and unnecessary animation.
- Default keyboard focus is a `2px` black outline with `2px` offset. Use white or cobalt when the surrounding surface needs another color.
- Default links have no underline. Distinguish them through position, weight, color, and focus; test inline links within surrounding text.
- Text selection is black with white text.

## 8. Portable CSS starter

This framework-neutral starter does not load fonts or recreate every component. Load Reddit Sans and Anton first.

Semantic aliases, spacing tokens, the minimum control target, and the generic heading formula below are recommendations for reuse. The source uses Tailwind v4 `@theme` and component-specific heading formulas. Copy supporting neutral tokens from section 2 as needed.

```css
:root {
  --color-ink: #000000;
  --color-paper: #ffffff;
  --color-brand-red: #ed1c24;
  --color-cobalt: #2b59ff;
  --color-surface: #f8f8f8;
  --color-muted: #4e4e4e;
  --color-rule: #dadada;
  --color-input-border: #5f5f5f;
  --color-primary: var(--color-brand-red);
  --color-secondary: var(--color-cobalt);
  --color-action: var(--color-ink);
  --font-sans: "Reddit Sans", ui-sans-serif, system-ui, sans-serif;
  --font-display: "Anton", Impact, "Arial Narrow Bold", sans-serif;
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;
  --space-16: 64px;
  --space-20: 80px;
  --layout-max: 1280px;
  --layout-gap: 50px;
  --radius: 0;
  --ease-editorial: cubic-bezier(0.22, 1, 0.36, 1);
}

*, *::before, *::after { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--color-paper);
  color: var(--color-ink);
  font: 400 16px/24px var(--font-sans);
}
a { color: inherit; text-decoration: none; }
button, input, select, textarea { font: inherit; }
:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
::selection { background: var(--color-ink); color: var(--color-paper); }

.container {
  width: 100%;
  max-width: var(--layout-max);
  margin-inline: auto;
  padding-left: max(16px, env(safe-area-inset-left));
  padding-right: max(16px, env(safe-area-inset-right));
}
.section { padding-block: var(--space-20); }
.chapter-rule { border: 0; border-top: 2px solid var(--color-ink); }
.display-heading {
  margin: 0;
  font-size: clamp(40px, 6vw, 80px);
  font-weight: 800;
  line-height: 1.05;
  letter-spacing: -0.025em;
}
.accent-primary { color: var(--color-primary); }
.accent-secondary { color: var(--color-secondary); }
.lead { font-size: 20px; line-height: 1.5; }
.card { border: 1px solid var(--color-rule); background: var(--color-paper); }
.button {
  display: inline-flex;
  min-height: 47px;
  min-width: 44px;
  align-items: center;
  justify-content: center;
  padding: 10px 24px;
  border: 1px solid var(--color-ink);
  border-radius: var(--radius);
  background: var(--color-action);
  color: var(--color-paper);
  font-size: 18px;
  font-weight: 700;
  line-height: 24px;
  text-align: center;
  cursor: pointer;
  transition: background-color 180ms var(--ease-editorial),
    color 180ms var(--ease-editorial);
}
.button:hover { background: var(--color-paper); color: var(--color-ink); }
.button-secondary { background: var(--color-paper); color: var(--color-ink); }
.button-secondary:hover { background: rgb(0 0 0 / 5%); }
.button:disabled { opacity: 0.5; cursor: default; }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

## 9. Applying the design to another project

1. Load the fonts, then establish the palette and semantic roles.
2. Build the container, typography scale, buttons, fields, markers, and rules first.
3. Compose the hero and one representative section. Check density and alignment before adding more sections.
4. Choose a list, reading column, grid, or asymmetric layout for each feature.
5. Use red for brand emphasis, cobalt for secondary emphasis, and black for primary actions.
6. Add real imagery where it explains the product or person. Keep image ratios consistent within each group.
7. Add motion after the static layout works, preserving a readable reduced-motion version.
8. Review mobile wrapping, keyboard use, contrast, empty states, and loading states before release.

### Adaptation checklist

- [ ] White canvas and black text establish the page before accents appear.
- [ ] Reddit Sans is the main family; Anton stays limited to short display elements.
- [ ] Large headings have clear hierarchy and at most one accent phrase.
- [ ] Red, cobalt, and black have consistent roles across pages.
- [ ] No yellow token, decorative gradients, rounded public cards, or blurred card shadows were introduced.
- [ ] Sections share container edges and a consistent spacing rhythm.
- [ ] Primary and secondary actions remain visually distinct.
- [ ] Cards improve grouping; simple content can remain an open list.
- [ ] Long titles, URLs, and metadata do not widen grid columns.
- [ ] Focus stays visible on white, black, and cobalt surfaces.
- [ ] Important small text meets the project's contrast target.
- [ ] Mobile controls have suitable hit areas; dropdowns work with keyboard and touch.
- [ ] Statistics, screenshots, testimonials, and content are real or clearly identified placeholders.
- [ ] Motion never leaves meaningful content hidden or blocks interaction.

### Copyable brief for another coding agent

> Use this design.md as the visual source for the new project. Build an editorial interface with a white canvas, black text, Reddit Sans typography, oversized tightly tracked headings, and one red or cobalt highlight per major heading. Use red #ED1C24 as the primary brand accent, cobalt #2B59FF as the secondary accent, and black #000000 for primary actions. Use square corners, thin borders, small square category markers, a centered 1280px container, generous section spacing, and asymmetric desktop layouts that stack on mobile. Keep most surfaces white and reserve solid accent blocks for selected content. Use Anton only for short monograms, badges, or cover lettering. Add restrained motion with reduced-motion support. Replace all project-specific identity and content. Follow this document's contrast and interaction guidance when reproducing existing components.

## 10. Source map for this repository

These files are implementation references, not dependencies when this document is copied elsewhere.

| Concern | Source |
|---|---|
| Tokens, base styles, focus, motion | [app/globals.css](app/globals.css) |
| Fonts and motion fallback | [app/layout.tsx](app/layout.tsx) |
| Container, buttons, headings, markers | [components/ui.tsx](components/ui.tsx) |
| Accent choices and text/fill mappings | [lib/accent.ts](lib/accent.ts) |
| Hero, quote, capabilities, milestones | [app/(site)/page.tsx](app/(site)/page.tsx) |
| Header and mobile navigation | [components/SiteHeader.tsx](components/SiteHeader.tsx) |
| Content offsets beneath fixed header | [components/SiteShell.tsx](components/SiteShell.tsx) |
| Featured project tiles | [components/FeaturedProjects.css](components/FeaturedProjects.css) |
| Project cards and cover fallbacks | [components/ProjectCard.tsx](components/ProjectCard.tsx) |
| Profile cards and branded exceptions | [components/ProfileCard.tsx](components/ProfileCard.tsx) |
| Forms and feedback | [components/ContactForm.tsx](components/ContactForm.tsx) |
| Article layout | [components/ArticleView.tsx](components/ArticleView.tsx) |
| Reading typography | [components/Markdown.tsx](components/Markdown.tsx) |
| Scroll reveals | [components/RevealRoot.tsx](components/RevealRoot.tsx) |
| Staggering | [lib/reveal.ts](lib/reveal.ts) |
| Footer and color strip | [components/SiteFooter.tsx](components/SiteFooter.tsx) |
