# Playbooks: how to build it, and what to do when the design review says X

Part 1 is for before and while you build. Part 2 is for after it is live. A look the person has chosen (a LOOK in `design.md`) always wins over
the general advice here: use its exact fonts, colours, radius and motion, and take from this page only what it leaves open.

# Part 1: Building

## Before designing
Ask once (the intake questions; reuse anything already answered). If they send a logo, photos, fonts, a mockup or sites they like, use them;
don't ask more design questions than that. "You pick" means choose from their trade. Never ask about frameworks or hosting, and never suggest
buying a library.

## Start from the client, not the category
1. **List 8 to 12 things only this client has:** its name and what it means, its place, materials, colours, numbers, rituals, and the printed things
   of its world (a ticket, a label, a menu board). The page's main idea and its memorable moment come from this list.
2. **Write a one-line design read:** audience, product, mood, colour approach.
3. **Name the kind of screen.** It decides how bold to be:

| Kind | For | How it behaves |
|---|---|---|
| Sell | landing, pricing, campaign | Bold, richly animated, one memorable moment. Choose the look yourself. |
| Operate | dashboards, forms, settings, admin | Calm and fast. Sketch 2 or 3 directions with their content; they choose. |
| Read | docs, articles | Type, line length and navigation first. Little motion. |
| Showcase | portfolios | The work is the picture; the chrome stays quiet. |

4. **Show a short plan, then build without waiting:** the sections, each section's colour, one or two scroll effects, the memorable moment.

## Build from tokens up
1. Design tokens: colours, type, spacing, radius, shadows, motion durations, in one token file.
2. Shared components: button, input, card, modal, toast, nav. Pages never restyle these one-off.
3. Page shell and background.
4. Fonts, with fallbacks.
5. Screens last, fixing only styles that bypass the shared components.

Replace every library component's own colours, spacing and durations with your tokens. One animation engine per page: don't mix `motion` and GSAP,
and check a component's dependencies before installing it.

## Landing-page craft
- **Interactive:** sections answer hover, press, scroll or drag. Strongly recommended for a page that sells, never for the sake of it.
- **Colour:** whole bands of palette colour rather than scattered accents. A gradient needs a job: joining two sections' colours, a corner glow, a closing glow, a sheen.
- **Type:** typefaces chosen for this client; the headline and the key numbers can be the picture.
- **Motion:** one orchestrated moment, not a fade-up on every section. Ease `cubic-bezier(0.16, 1, 0.3, 1)`. Animate only `transform`, `opacity`, `filter`, `clip-path`.
- **Smooth scroll:** Lenis with `lerp: 0.1`, `syncTouch` off, `anchors: true`, synced to the animation engine; off under reduced motion.
- **Content:** real prices, hours, photos and answers.

## Before hand-over
- Works and looks right from 320 to 1920px wide; checked in light and dark if it has both.
- Every screen has its states: loading skeleton, empty, broken image, load error with "Try again", a message per form field, a confirmation for every action.
- Text contrast 4.5:1 (3:1 for large text and control borders); a visible `:focus-visible` ring on every control.
- Under reduced motion the page is complete and still, smooth scroll and scroll effects included.
- At most 100 KB of CSS and JavaScript (gzipped) on the first screen; WebGL, canvas and video load after first paint. No layout jump while loading.
- Libraries credited in `THIRD-PARTY.md` (`reference/ui-libraries.md`).

# Part 2: If the design review says X, do Y

Pilot's design review (`reference/pick-a-look.md` §0) lists findings with a priority. Work them in order: **P0** broken, **P1** a health
problem (people can't use it), **P2** a craft problem (it works but looks generated), **P3** polish. Each playbook below is one move.
Do one move at a time. Only the first review calls for these; later ones list small improvements, so make just those and keep the look.

## Fix first (P0, P1): no taste needed
- **overflow, wrapped, targets, contrast, focus, labels**: do exactly what the finding's `fix` says. Do not restyle while fixing.
- **placeholder, generic_title**: replace every filler word with the person's real names, items, prices. Name the tab.

## Typeset (type_care, hierarchy, tight_type)
Headline 3x the body size or more; letter-spacing between -0.01em and -0.03em on big type; a normal space always separates words.
One heading face with character, one plain face for reading. Line length about 68 characters. Never more than three sizes in a view.

## Layout (grid, edge_padding, misaligned, cramped, three_cards)
One container, one left edge for every section heading. 16 to 24px side padding on phones. Buttons at least 12px top and bottom, 20px
left and right. Replace a row of three identical cards with one large item and two smaller, or with the real thing (timetable, price list, map).

## Animate (no_motion, motion)
Name one motion thesis first: the single thing that moves on arrival (a headline that wipes in, a table that ticks, a stamp that lands).
Then a soft reveal per section, and a response on hover and press. Under `prefers-reduced-motion: reduce` show the still page. No
fade-and-rise on everything: if everything moves, nothing leads.

## Colorize (stock_look, purple_gradient, round_everything)
One ground, one accent taken from the business's own world, one text colour. No purple-to-blue gradient, no gradient headline, no glowing
blobs. If you remove the neon, do not replace it with cream paper and an italic serif: that is the same habit with the opposite costume.

## Distill (kpi_hero, numbered_labels, new_pill, overcorrected, paper_edition)
Take a trick away. Cut the strip of big numbers unless each number is true and specific. Drop "01, 02, 03" unless the order matters. Drop the
"New" pill. Keep at most one of: italic accent word, spaced capital labels, pill buttons.

## Background (plain_background)
The first screen needs something behind the words: a pattern or grain in the palette's own colours, soft light, a photograph, or a slow animated
background. On a React app take one from React Bits (Aurora, Silk, Dot Grid, Squares, Particles); on a plain page write the same idea in CSS gradients.
Keep text on a calm area, keep the contrast, and show a still version under `prefers-reduced-motion`. One background, never a stack of effects.

## Imagery (no_photos, stock_images)
Add pictures: a large one on the first screen and one per thing offered. In order: the owner's own; ones you generate, in one art direction;
public-domain photos from `https://api.openverse.org/v1/images/?q=<subject>&license=cc0,pdm`, looked at and downloaded into the app. If you can do
none of those, design without pictures: no placeholder or empty slot, just large type and bands of colour. Never hide text until a script reveals it. No placeholder services (picsum, pravatar), no address from memory, no posed strangers, and never pass a stand-in off as their
real product or people. Then give one or two of them movement: a slow hero zoom, a clip-path reveal on scroll, or a hover zoom, still under reduced motion.

## Copy (filler_copy, repeats, button_words, emoji_icons)
Say what the person gets in a customer's words. Ban "seamless", "elevate", "unlock", "empower", "streamline". Buttons say what happens
("Book my class"). Make each row of data different and believable, or show the pattern once.

## States (empty_state, and every list and form)
Design four states for each: empty (say what is missing and give one button), loading (a skeleton the shape of the content), error (what
went wrong and what to do), success (say what changed). Do this before polishing the happy path.

## Polish (P3)
Alignment to the pixel, one radius for controls and another for cards, consistent icon set, focus rings that match the look. Last.
