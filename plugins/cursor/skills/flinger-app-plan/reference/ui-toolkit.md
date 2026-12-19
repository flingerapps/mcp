# UI/UX toolkit — what to suggest, and how to build it without a template look

Read this after `design.md`. `design.md` fixes the LOOK (exact tokens). This file gives you more to offer: directions
beyond those looks, components and effects worth reaching for, and a review pass before hand-over. It uses only the free,
no-login parts of open-source projects; the licence of each is on the line that names it. Nothing here needs an account. Where a rule here disagrees with `design.md`
or the deploy contract, those win.

## How to use it (in this order)

1. **Direction** — offer the person two or three ways the app could feel (§1), in plain words, with your pick first.
   Not a menu of fifty. One sentence each, tied to their trade and the answer to "how should it look?".
2. **System** — turn the pick into exact tokens, in the same shape as the LOOKs in `design.md` (type, ground / surface /
   text / muted / hairline, accent + pressed, radius, motion, the signature). A direction without numbers is a vibe, and
   a vibe is what produces the generic result.
3. **Components** — choose from §3 only what the app's one core object needs.
4. **Effects** — at most ONE signature effect and ONE ambient one (§4), each with the fallback that ships by default.
5. **Review** — run §6 before you hand it over, and say in one line what you checked.

## 0. Rules that apply to everything below

- **The effect serves the object.** `design.md` says what the app is about; an effect that does not make that thing
  clearer or more wanted is decoration. Cut it.
- **Budget.** The first screen stays under 100KB of CSS and JS. Anything WebGL, canvas or 3D loads AFTER first paint
  (dynamic import, on idle or on scroll-in) and never blocks the headline or the main action.
- **Always a still fallback.** Every animated or GPU effect has a designed static state: for `prefers-reduced-motion`,
  for no WebGL / no WebGPU, for a low-power phone, and for the first paint. The page must be complete without it.
- **Pause what is off-screen** and stop ambient motion when the tab is hidden.
- **Colours come from the chosen palette**, never a library's demo colours. A shader whose defaults are
  `#5100ff, #00ff80, #ffcc00, #ea00ff` is a demo, not a design.
- **No account, no login, no network in the build.** Copy source into the app's own folder; the build never calls a CLI that
  signs in, and the app never depends on a third-party service to render. Dependencies pinned exactly, in `dependencies`.
- **Keep the licence with the code.** Anything copied in goes in a `THIRD-PARTY.md` in the app: name, source URL, licence,
  copyright line. MIT and Apache-2.0 require that; it takes a minute and protects the client.
- **Words do design work.** Button labels say what happens; errors say what to do next; empty states say what goes here.
  (`design.md` already bans "Submit" and "Success!" — hold the whole app to that standard.)

## 1. Directions to offer (beyond the LOOKs in design.md)

Pick by trade and by how it should feel. Source: Design Taste (MIT) genre packs, and the Better Design (MIT) system list.
Say what it is in a sentence, then write real tokens for it.

| Direction | Feels like | Good for |
|---|---|---|
| Editorial minimal | Swiss print: warm paper, ink, one vermilion accent, serif + mono, hairline grid, numbered sections | portfolios, studios, writers, consultants |
| Quiet luxury | Private-bank annual report: ivory, deep ink, brass or oxblood accent, serif with italic flourishes | jewellers, interiors, high-end services, hospitality |
| Japanese minimal | Wabi-sabi: rice paper, sumi ink, one seal-red mark, mincho serif, negative space as the layout | ceramics, tea, wellness, architecture, gentle brands |
| Dark tech | Near-black, hairline borders, mono metadata, one restrained accent | developer tools, dashboards, SaaS, analytics |
| Corporate trust | White, one deep-blue accent, evidence tables, compliance chips, restraint as the brand | clinics, law, finance, B2B, anything handling money or health |
| Playful colour | Sticker-poster: giant heavy type, thick ink outlines, two saturated inks, hard offset shadows | kids, events, snacks, community, games |
| Neo-brutalism | Ink-bordered everything, 6px hard shadows, one hot + one cool accent, chunky pills | young consumer products, creators, launches |
| Retro print | Riso / 70s–80s: warm stock, pigment inks, halftone dots, misregistered offsets, stamps | cafés, bars, record shops, merch, festivals |
| Brutalist industrial | Blueprint: visible grid rules, heavy caps, one signal colour, mono coordinates | workshops, engineers, logistics, tools |
| Cinematic motion | The page as a film: alternating scene canvases, a live product screen, scrubbed index | launches and one-page products with a story to tell |

For product and SaaS feels, Better Design's references are worth borrowing the *principles* from: Linear and other developer-tool products
(dark, minimal, one accent), Stripe (premium light, layered shadows), Notion (flat, border-led), Airbnb (warm, rounded,
photo-led), Apple (premium, generous space, pill buttons), Cinematic Dark and Editorial Dark (content-first media, serif
display), Pillow Light and Tactile Minimal (soft, comfortable).

**Borrow the feel, never the brand.** Do not copy another company's logo, wordmark, name, proprietary typeface (Apple's
SF Pro is not ours to ship) or distinctive trade dress for a client. Say "in the spirit of Linear" to the
person if it helps them choose; the shipped app uses open fonts and its own mark (`design.md`, THE MARK).

## 2. Design judgement that stops the generic look

From Design Taste's core skill and Superdesign's method (both MIT; the method only, not its hosted tool): *read the brief → declare a design read → ban the
defaults → craft the details → check.*

- **Write the design read first** — three lines, before any code: who this is for, the one feeling, the one thing the eye
  lands on. If you cannot write them, you do not know what you are building yet.
- **Ban the AI defaults by name:** indigo-to-purple gradient, centred hero over three identical feature cards, Inter on
  slate-900, `rounded-2xl` on everything, glassmorphism with no reason. If you catch one, change it.
- **Explore before committing** when the stakes are high (a brand site, a launch): sketch two directions as one-screen HTML
  files, look at both, choose. Do it with two static pages: no account, works the same everywhere.
- **Existing app?** Read its current UI and tokens first and design *into* that system (Superdesign's rule); do not paste a
  new look over the top.
- **Match the register to the audience:** a funeral director and a skate shop do not share a type scale.

## 3. Components worth suggesting, by need

`ui-libraries.md` is the main list of libraries to suggest (runtime for runtime, with what each asks of you); where it
disagrees with this section, it wins. The sources below are also fine to use under the licences named here.

All React-based sources assume a Vite or Next build; for plain HTML/CSS apps take the idea and write the CSS yourself.
Copy source in; never leave a runtime dependency on a registry.

| The app needs… | Reach for | Source (licence) |
|---|---|---|
| Headline or hero text that arrives with intent (reveal, word cascade, underline draw, highlighter sweep, shimmer, count-in) | Pure-CSS text animations — the keyframes are the whole mechanism, so no animation library and no client JavaScript. Fine in plain HTML too: copy the `@keyframes`. | Trickle UI Kit (MIT) |
| Micro-interactions: morphing dialogs, expanding cards, animated tabs and disclosures, text effects, smooth transitions | Small React motion components on `motion` + Tailwind | Motion Primitives (MIT) |
| A number that counts up, range sliders, drag-to-reorder, a carousel, a file-upload drop zone, a password field, timeline reveals, image reveals / clip-path | Ready components | UI Layouts (MIT) |
| A designed hero background: mesh gradient, grain, dot patterns, fluid colour, shapes masked to text or a logo | GPU shaders, zero dependencies, one `<canvas>` | Paper Shaders (Apache-2.0) |
| Accessible, consistent form and page structure with no design of its own | Plain semantic HTML and the LOOK's tokens | — |

Suggestion patterns that work (offer the one that fits, never the list):

- **Ordering / menus / shops:** the product as a large, well-cropped tile with a state you can see at a glance; a tapped
  card that responds (motion-primitives style); a counter that ticks when the basket changes; a calm background, not a busy one.
- **Bookings:** a calendar or slot picker that is the biggest thing on the screen; a confirmation "moment" (`design.md`)
  with a stamp or tick; a reminder offer.
- **Portfolios and studios:** a typographic hero (text reveal), work shown as large images with a hover reveal,
  an editorial or Japanese-minimal direction, almost no chrome.
- **Dashboards and internal tools:** dark-tech or corporate-trust, tabular numbers, one accent for the thing that needs
  attention, skeleton loaders, no ambient effects at all.
- **Landing pages:** the 8-second rule — a stranger knows what it is, who it is for and what to press within eight
  seconds; one primary call to action repeated, not five different ones; proof (a real name, a real number) near the action.

## 4. Effects — the signature moment and the ambient layer

Pick at most one of each. Both need the fallbacks in §0.

**Ambient (behind the content, never competing with it):**
- Paper Shaders `MeshGradient`, a grain or dot pattern, in the palette's own colours, slow (`speed` ≤ 0.2), masked so
  text sits on a calm area. Pin the exact version — the package ships breaking changes while it is `0.0.x`. Static
  fallback: a CSS gradient with the same colours.
- Pure-CSS patterns (halftone dots, ruled lines, grain via SVG noise) cost nothing and suit the printed directions.

**Signature (the one thing people remember):**
- Text: a reveal, a decrypt/scramble resolving to the real word, a highlighter sweep on the key phrase.
- Cursor / pointer: a trail, spotlight, magnetic button or ripple *on the hero only* — never site-wide, never on touch
  devices (there is no pointer), never over form fields.
- Scroll: a pinned sequence or a scrubbed reveal for a story page. Transform and opacity only.
- Heavy GPU (liquid, glass, shatter, particles, 3D blobs): Canvas UI (MIT + Commons Clause), UI Layouts. Reserve
  for a brand-forward hero or a launch page the client asked to feel spectacular. Not for a menu, a booking page or a tool.

**Never:** several signature effects at once; effects on the primary form or checkout; motion that repeats on every
scroll; anything that moves under a user who asked for reduced motion; layout that shifts when the effect loads.

## 5. Caveats per source — read before you promise anything

- **Superdesign (MIT):** use the *method* (§2) only. Its canvas needs the `@superdesign/cli` and a `superdesign login`,
  so it is out: never suggest it, install it or depend on it.
- **Better Design (MIT):** design-system files. Use §1 and §6 here. The systems imitate well-known brands — see "borrow the feel".
- **Design Taste (MIT):** installs as agent skills in the person's own tool. The genre list (§1) and checklists (§6) come
  from it; there is no need to install anything for them to work here.
- **Canvas UI (MIT + Commons Clause):** free to use inside a client's site, including paid work. You may NOT sell,
  sublicense or redistribute the components themselves, alone, in a bundle, or as a ported version — so never put its source
  in a template pack or starter kit. It relies on experimental browser APIs and WebGL/WebGPU, with a degraded fallback;
  design the page so the unwrapped content is already complete.
- **Paper Shaders (Apache-2.0):** commercial use needs no visible credit; keep the LICENSE and NOTICE files if you
  redistribute the code. Pin the version.
- **UI Layouts (MIT):** needs `motion`, Tailwind, and the small `cn()` helper. Check each component you copy; they vary in
  weight, and some are heavy 3D (`three`).
- **Hyperiux:** out. Every install, free effects included, needs a Hyperiux login. Do not suggest or install it.
- **Motion Primitives (MIT):** labelled beta; the code changes between releases. Copy components in and pin; do not
  track the latest.
- **Trickle UI Kit (MIT):** v0.1 and installed through the shadcn CLI. In a plain-HTML app, copy just the CSS keyframes.
- **Cursify:** not in this list. It has no licence, so we cannot reuse its code. Do not suggest it.

## 6. Review pass before hand-over

Do this against the running page, at 360 / 768 / 1024 / 1440px, and fix what fails. It is the short form of Better
Design's WCAG and visual-design rules and Design Taste's checklists.

- **Hierarchy:** one clear first thing; the largest text is at least 3× body size; the primary action is obvious.
- **Contrast:** 4.5:1 for body text, 3:1 for large text and for UI parts (borders of inputs, icons that carry meaning).
  Check text on the accent, text on images, and the muted colour on the surface.
- **Keyboard and focus:** every control reachable by Tab in a sensible order; a visible `:focus-visible` ring in the
  app's own colour; no keyboard trap in a dialog; Escape closes it and focus returns to what opened it.
- **Semantics and labels:** real `<button>`, `<a>`, `<label>`, headings in order, one `<h1>`; alt text that describes;
  inputs have visible labels (not placeholder-only); errors are tied to their field and say how to fix it.
- **Targets:** 44px minimum on a phone, with space between neighbours.
- **Motion:** `prefers-reduced-motion` honoured everywhere; nothing flashes; nothing moves for more than ~5s without a way to stop it.
- **Spacing and type:** everything on the 8px scale; one display face, one text face; no line over 68 characters;
  `tabular-nums` on changing numbers.
- **Loading:** space reserved for images so nothing jumps; a skeleton or an optimistic state instead of a bare spinner;
  fonts preloaded with `font-display: swap`; Core Web Vitals in mind (LCP image not lazy-loaded, no layout shift from
  late fonts or effects).
- **Words:** every button says what it does; every empty state says what goes there and what to do; no lorem ipsum.
- **The effect test:** turn the effect off. Is the page still good? If not, the effect was hiding a weak page — fix the page.

## 7. Offering this to the person

Keep it conversational and short — they asked for an app, not a design course. For example:

> "Three ways this could feel: **quiet luxury** (ivory, deep ink, one brass accent — calm and expensive), **retro print**
> (warm stock, halftone dots — friendly, a bit nostalgic), or **editorial minimal** (white space, big serif — lets your
> photos lead). I'd go with the first for a jeweller. Shall I?"

If they say "you pick", pick, state the pick in one line and carry on. Later, when you propose the three enhancements
(`next.md`), a UI one belongs among the quick wins: a signature text reveal on the hero, a designed empty state, or a
proper confirmation moment.
