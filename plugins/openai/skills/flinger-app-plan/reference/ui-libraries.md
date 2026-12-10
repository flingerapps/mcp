# UI libraries — which ones to suggest, and the rules that come with them

Read this after `ui-toolkit.md`, when the design needs more than plain CSS: a text reveal, a smooth scroll, a chart, an
animated tab, a 3D icon. It is the list of libraries Flinger will suggest, each checked for commercial use, with what
each one needs and what it asks of you in return.

**Installing needs a shell.** In a plain chat with no terminal, don't pick from here: use plain CSS and the pure-CSS
effects in `ui-toolkit.md`. Where you can run scripts, everything below applies.

**Licences last fully checked on 9 December 2026. Re-check by 8 January 2027.** If today is later, tell the person in one
line that the list is due for a re-check, and open each chosen library's licence link before installing it. Licences change,
GSAP's own terms say so. This is not legal advice.

## 1. Check the runtime first

Many Flinger apps are plain static pages (HTML, CSS, JavaScript, no build). The React libraries cannot run there. Look
at what the app builds with, and choose only from its column.

| Library | Plain static page | Vite + React | Next.js | What it is for |
|---|---|---|---|---|
| `motion` (vanilla `animate`, `scroll`, `inView`) | yes | yes | yes | Hand-built interface motion: open, expand, confirm, a load sequence |
| Lenis | yes | yes | yes | Smooth scrolling. Landing pages and showcases only |
| GSAP | yes | yes | yes | Scroll storytelling, complex timelines. See §3 before using |
| Haikei | yes | yes | yes | A generated SVG background, only if its shape comes from the client's own world |
| 3dicons (CC0) | yes | yes | yes | 3D icons as illustration, for playful directions |
| Uiverse, Galaxy repo only | yes | yes | yes | Small CSS pieces: loaders, toggles, checkboxes |
| React Bits (free library) | no | yes | yes | Animated text, backgrounds, interactive effects |
| Vengeance UI | no | yes | yes (some pieces need it) | Animated React + Tailwind components |
| Kokonut UI (free library) | no | yes | yes | Animated components, AI-chat parts |
| Motion Primitives | no | yes | yes | Text effects, sliders, animated numbers, image comparison |
| Animate UI | no | yes | yes | Animated tabs, switches, accordions, toasts on shadcn |
| Bklit UI | no | yes | yes | Charts: area, bar, line, pie, funnel, heatmap and more |
| Uilora (free components) | no | no | no | React Native and Expo apps only |

For a static page that wants a React Bits or Vengeance UI feel: take the idea and write it with `motion`, CSS or Lenis.
Or say it needs a Vite + React build and let the person choose. Never switch the app's build for the sake of an effect.

## 2. Pick by need (one signature effect, never a pile)

- **Simple motion that must sit closely in the app's own components** → `motion`.
- **Tabs, switches, accordions, toasts that respond to a tap** → Animate UI (shadcn apps only), calmed down to fit the look.
- **A ready-made hero or text effect** → React Bits or Vengeance UI. For a carousel, ticker, animated number or text
  scramble check Motion Primitives first. For chat and prompt screens, Kokonut UI's AI parts.
- **A chart** → Bklit UI, in the app's colours, animation off under reduced motion, with a text summary for screen readers.
- **Smooth scroll** → Lenis, on landing pages and showcases only.
- **Dashboards, menus, bookings, internal tools:** only effects that answer something the person did. No ambient
  backgrounds, no text animation.

On Vite or Next landing pages, React Bits and Vengeance UI are the default for the one signature effect. Choose
components whose `dependencies` fit the page's single animation engine and the budget. Never run `motion` and GSAP on one page.
`motion-plus` (Motion+) is a paid product: never import it, never run `npx motion-ai --plus`.

## 3. Rules that always apply

- **First screen under 100 KB of CSS and JavaScript** (gzipped, frameworks included). Heavier effects load after first paint.
- **GSAP on Flinger: prefer `motion`.** Read against GSAP's terms (30 May 2025): its ban is on tools that let people build
  visual animations *without code* to rival Webflow, and its FAQ says AI-generated GSAP code is not a banned use, so building an
  app with GSAP in it is fine. The open point is its plain-English summary, which says free use holds "as long as end users are not
  charged a fee of any kind to use your product or gain access to any part of it" (the numbered terms don't say it). So: use GSAP
  only when `motion` genuinely cannot do the job **and the app charges nobody for access** (a booking fee, a membership, a
  paywall). A React Bits or Vengeance UI piece that pulls in `gsap` is GSAP too.
- **Commands run while you write the app, never in Flinger's build.** `npx shadcn add ...` copies source into the app's own
  folder. The build itself never signs in, never fetches from a registry or CDN, never needs the network. On a static page
  save the library file into the app's folder, don't load it from a CDN. Pin every package to an exact version in `dependencies`.
- **The colours, spacing and motion come from the app's tokens**, not the library's demo values. Wrap or extend the app's own
  Button and Card; never add a second one. Reduced motion shows a finished still page.
- **Keep a record.** List every library the app uses in a `THIRD-PARTY.md` at its root: name, source URL, licence, copyright
  line, and the licence text for MIT and Commons Clause code (for Uilora, a link to its terms). `motion` and GSAP too. The
  install commands copy the code without its licence file, so this is what keeps the notice with the app.
  `python scripts/check_licences.py <app-folder>` fails when a library is in use but missing from it (`check.py` runs it as a warning).
- **Never redistribute.** React Bits and Animate UI (MIT + Commons Clause) and Uilora's terms forbid passing the components on as
  such. Their code may live in a person's own app and nowhere else: not in Flinger's sample apps, templates, starters or kits, and
  not in any public "view source", gallery or remix feature. The same rule is applied to every copied-in library here, so
  nothing is checked case by case. For a sample or template: `python scripts/check_licences.py <folder> --shared`.

## 4. The conditions, per library

| Library | Licence | Asks |
|---|---|---|
| React Bits (free library only) | [MIT + Commons Clause](https://raw.githubusercontent.com/DavidHDev/react-bits/main/LICENSE.md) | Fine in a commercial app. Don't sell, sublicense or redistribute the components or their exports, or run its tools as a hosted service |
| Vengeance UI | [MIT](https://raw.githubusercontent.com/Ashutoshx7/VengeanceUI/main/LICENSE) | Keep the copyright and licence notice. Assumes Next.js App Router, TypeScript, Tailwind and `@/*`; 2 pieces import Next.js, 3 use `next-themes` |
| Animate UI | [MIT + Commons Clause](https://raw.githubusercontent.com/imskyleen/animate-ui/HEAD/LICENSE.md) | As React Bits. Keep the notice |
| Motion Primitives | [MIT](https://raw.githubusercontent.com/ibelick/motion-primitives/main/LICENCE.md) | Keep the notice. Beta, repo on React 18 and Motion 11: test each piece on the app's versions |
| Kokonut UI (free library only) | [MIT](https://raw.githubusercontent.com/kokonut-labs/kokonutui/main/LICENSE) | Keep the notice. Needs a shadcn setup |
| Bklit UI | [MIT](https://raw.githubusercontent.com/bklit/bklit-ui/main/LICENSE) | Keep the notice. Only the `bklit-ui` repo counts; the older analytics repo has a different licence |
| `motion` and its AI kit | [MIT](https://raw.githubusercontent.com/motiondivision/motion/main/LICENSE.md) | The AI kit repo has no licence file: use it as a tool, never copy its files into anything shared |
| Lenis | [MIT](https://raw.githubusercontent.com/darkroomengineering/lenis/main/LICENSE) | Keep the notice. Import `lenis/dist/lenis.css` |
| GSAP | [Standard "no charge" licence](https://gsap.com/community/standard-license/) | Free in commercial apps, not open source, but its summary says users must not be charged for access (§3). Never in a no-code animation tool. Don't remove its notices |
| Haikei | [FAQ on its pricing page](https://haikei.app/pricing) | Personal, professional and client use, no credit needed. Don't use its designs to build a similar generator. Save a copy of the FAQ wording with the app's assets |
| 3dicons | CC0 | Nothing. Save the licence wording from the site with the assets |
| Uiverse (Galaxy repo only) | [MIT](https://raw.githubusercontent.com/uiverse-io/galaxy/main/LICENSE) | Keep the notice. Don't copy from the site itself: newer items' terms aren't confirmed |
| Uilora (free components, React Native/Expo only) | [its terms](https://www.uilora.com/terms) | No component packs. Open-source projects must credit it. Not for the web |

**Not covered:** React Bits Pro, the 3dicons Pro editor, Motion+, Haikei Pro, Kokonut UI Pro. They are separate paid products.

## 5. Install

This plugin has no shell, so there are no install commands here. Use what needs no copy step: `motion`, Lenis and (only as §3 allows) GSAP go in `package.json`, and Flinger's build installs them; plain-CSS pieces and exported files (a Haikei SVG, 3dicons, a Uiverse CSS piece) go in the app's own folder. For a React Bits or Vengeance UI feel, write the idea yourself with `motion` or CSS. Name every library in `THIRD-PARTY.md`.

## 6. Look, don't copy

These show other companies' live designs and give no right to reuse. Take the idea, never the layout, copy or assets:
[Navbar Gallery](https://www.navbar.gallery/) (navigation), [Footer Design](https://www.footer.design/) (footers),
[CTA Gallery](https://www.cta.gallery/) (calls to action; its Framer templates have no licence), [Supahero](https://supahero.io/) (heroes).

**Not approved, don't copy their code or assets even where free:** 21st.dev, Skiper UI, Animmaster, Scrolltide, MotionSites
(paid; its terms ban sharing its prompts and code, and scraping). If the person insists on one, they check its terms and hold
the licence themselves, and none of it goes into anything Flinger ships.

## 7. Don't let them make it generic

One memorable effect per page, tied to something only this client has. An effect chosen because it looks impressive is a default.
3D icons need a reason in the brief, one set and one angle per page, and never stand in for real pictures of the product.
Decorative images get `alt=""`; every image gets `width` and `height`. A Haikei wave or blob that is not from the client's own
world is part of the AI look: leave it out.
