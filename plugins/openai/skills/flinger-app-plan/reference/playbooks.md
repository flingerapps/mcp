# Playbooks: how to build it, and what to do when the design review says X

Part 1 is for before and while you build. Part 2 is for after it is live. A look the person has chosen (a LOOK in `design.md`) always wins over
the general advice here: use its exact fonts, colours, radius and motion, and take from this page only what it leaves open.

# Part 1: Building

## Before designing
Ask once (the intake questions; reuse anything already answered). If they send a logo, photos, fonts, a mockup or sites they like, use them;
don't ask more design questions than that. "You pick" means choose from their trade. Never ask about frameworks or hosting, and never suggest
buying a library.

<!-- canon:start -->
## Start from the client, not the category
LIST 8 to 12 THINGS ONLY THIS CLIENT HAS: the name and what it means, the place, the materials, colours, numbers, rituals, and the printed things of their world (a ticket, a label, a menu board). The page's main idea and its memorable moment come from this list, not from the category.
WRITE A ONE-LINE DESIGN READ: audience, product, mood, colour approach.

## The kind of screen, and a short plan
NAME THE KIND OF SCREEN: sell (landing, pricing, campaign: bold and richly animated), operate (dashboard, form, admin: calm and fast; sketch 2 or 3 directions with their content and let them choose), read (docs, articles: type first), or showcase (portfolio: the work is the picture, the chrome stays quiet).
SHOW A SHORT PLAN, then build without waiting: the sections, each section's colour, one or two scroll effects, the memorable moment.

## Build from tokens up
BUILD IN THIS ORDER: design tokens (colours, type, spacing, radius, shadows, motion durations); shared components (button, input, card, modal, toast, nav); the page shell and its background; fonts, served from the app itself (an `@fontsource` package, or the font files beside the page; never linked from Google, which hands every visitor's address to Google) with fallbacks; screens last, which never restyle a shared component one-off. Replace every library component's own colours, spacing and durations with your tokens. One animation engine per page: never mix `motion` and GSAP.

## Sell pages default to rich, live, 3D
ON A SELL OR SHOWCASE PAGE (landing, campaign, launch, product, pricing, portfolio), THE DEFAULT IS AMBITIOUS, EVEN WHEN THE PERSON SAYS NOTHING ABOUT MOTION OR 3D. Build it live, animation-rich and scroll-driven: a pinned or travelling hero, scenes that change as you scroll, an animated textured background, hover and drag that answer, numbers that count, type that moves. Every such page has a 3D hero, drawn in code (see THREE_D): the thing itself when it is physical (a can, bottle, shoe, watch, device, car, a building, a dish), otherwise one object from the client's own world. The hero is a real picture first (see PICTURES), with the 3D and the motion layered on it, never in its place. Say what you chose in the short plan and offer to calm it down; never ask first whether they want motion. A plain page with fade-ups is a failure here, not a safe choice. This does NOT apply to a working tool (operate): that stays calm and fast, with one small 3D object (see THREE_D).

## Landing-page craft
ON A LANDING PAGE: sections answer hover, press, scroll or drag (strongly recommended, never for its own sake). Use whole bands of palette colour rather than scattered accents. Make the headline or the key numbers the picture. Use a gradient only with a job (joining two sections' colours, a corner glow, a closing glow). One orchestrated moment, not a fade-up on every section: ease cubic-bezier(0.16, 1, 0.3, 1), animate only transform, opacity, filter and clip-path. Smooth scroll (Lenis, lerp 0.1, syncTouch off, anchors on) is for landing pages only and off under reduced motion. Use real prices, hours, photos and answers.

## 3D from the page's own subject
EVERY page has 3D, sized to the page, and it shows the page's own subject (a fossil atlas: a skull; a hair salon: scissors; a shop: the thing it sells), never a stock ring, cube or blob. A showcase or sell page gets a 3D hero. A working tool gets one small object, 160px at most, in its header, sign-in or empty screens: never over a table or a form, no scroll effects, made large only if the person asks. For a hero, use an approved library only if it draws the client's own object; otherwise draw it in code as ONE WebGL2 canvas (about 350 lines is normal: a lathe shape, a painted label, a lighting shader) that travels through the sections with the scroll and answers drag or pointer. Rules: one canvas; pixel ratio at most 1.75; nothing drawn while the tab is hidden; the first screen still under 100 KB of CSS and JavaScript; if WebGL2 is missing the canvas hides and every section's copy stands on its own; under reduced motion no spin, fizz, smooth scroll or pinned scene. Never a stock or generic 3D render.

## Pictures on every page that sells or shows
A PAGE THAT SELLS OR SHOWS SOMETHING SHIPS WITH PICTURES, EVEN UNASKED: ONE LARGE ONE ON THE FIRST SCREEN AND ONE PER THING IT OFFERS. No imagery looks like a form (a dashboard or form-only tool needs none). TRY EACH SOURCE IN ORDER: 1) the owner's photos; 2) pictures you generate from one art direction (subject, light, palette, angle), no words in them; 3) public-domain photos from https://api.openverse.org/v1/images/?q=SUBJECT&license=cc0,pdm, looked at, then saved in the app; 4) only when none is possible: no picture, no grey box or held-open space, and say so at hand-over. NEVER write an image address from memory or use picsum, pravatar or source.unsplash.com. A made or free picture sets the mood: never pass it off as their product, premises or staff, or put it beside a testimonial. Text over it sits on a calm area or scrim. Name the stand-ins at hand-over.

## Remove the tells of a generated site
REMOVE THESE TELLS BEFORE HAND-OVER: one 4 or 8 point spacing scale; at most three radii and two shadow styles; hover and press never shift the layout; no sparkle icon or emoji-as-icon; every link, social icon, tab, accordion, carousel, modal and toggle works (a social icon links to the real profile or goes, never `#`); testimonials are attributable (name, role, link) or left out; the footer names the real owner and the current year; one clear promise on the first screen.

## Real brands
A drawn product of a real company stays a local concept, never published, unless the person owns the brand or is licensed to use it.

## Installing libraries
Install libraries from npm, or save their release files inside the app (a Flinger build can't fetch from a CDN while running). Never paste a library's source into your own files, never load one from a CDN, never use one in a Flinger sample or template, pin exact versions, and add a line to THIRD-PARTY.md the moment you install one. The one exception to "don't hand-roll": the single signature effect on a showcase page, when no approved library draws the client's own object.

## Look and fix before you fling
BEFORE YOU FLING, if you can open a browser, screenshot the page at 320, 390, 1024 and 1440 px wide and fix what you see (overlaps, a headline covered, sideways scroll, a broken short screen): at most two rounds. Then fling it.

## Before hand-over
CHECK BEFORE HAND-OVER: it works and looks right from 320 to 1920 px wide, in light and dark if it has both. Every screen has its states: loading skeleton, empty, broken image, load error with "Try again", a message per form field, a confirmation for every action. Text contrast is 4.5:1 (3:1 for large text and control borders) with a visible focus ring on every control. Under reduced motion the page is complete and still. At most 100 KB of CSS and JavaScript (gzipped) load with the page, WebGL, canvas and video load after first paint, and nothing jumps while it loads (layout shift under 0.1).
<!-- canon:end -->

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
blobs. Cream paper with an italic serif is just as common a default, so don't reach for that either.

## Distill (kpi_hero, numbered_labels, new_pill, paper_edition)
Take a trick away. Cut the strip of big numbers unless each number is true and specific. Drop "01, 02, 03" unless the order matters. Drop the
"New" pill. Set headlines and labels plainly.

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
