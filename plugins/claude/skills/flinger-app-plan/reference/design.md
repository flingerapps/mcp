# How it must look

_Generated from Prompt Lab. Do not edit by hand._

THE LOOK — NOTEBOOK — handwritten, human, slightly imperfect
Build it with exactly these numbers, not with your own defaults. This is the difference between an app that looks made and one that looks generated.
- Type: Patrick Hand for headings and small labels, Inter (400/500) for anything people must read carefully, from Google Fonts with a fallback stack. Headline clamp(2.2rem, 6vw, 3.4rem)/1.1.
- Ground #FBF7EC (paper), surface #FFFDF6, text #2A2721, muted #6F6959, rule #E4DCC7. Draw faint ruled lines behind long text blocks with a repeating-linear-gradient. Add <meta name="theme-color" content="#FBF7EC">.
- Accent: #C3452F with #96331F (pencil red). The accent carries the primary action and the one thing each screen is about — never both sides of the same control, never a whole page of it.
- Radius 6px with slightly uneven 2px borders. Important cards look taped down: a small rotated tape strip at one corner. Checkboxes and ticks are drawn, not default.
- Almost none: a 1deg wobble on hover for tapped cards, ink-drawn underlines on links. Off under prefers-reduced-motion.
- The signature: it looks like somebody's good notebook — ruled paper, tape, a hand-drawn tick.
- Layout: one column on a phone; a centred column at a maximum of 34rem for forms and reading, wider only for tables. Space on an 8px scale (8, 16, 24, 32, 48, 64). Every screen is a composition with a clear first thing to look at, not a stack of boxes.
- An eyebrow badge above the headline (a small pill with the app's name and, if it suits, one emoji) — never an emoji inside the heading itself.

---

NOTHING MAY LOOK LIKE A DEFAULT
The tell of an AI-built app is browser defaults showing through. Style every one of these, or it looks unfinished:
- Links (never the blue underlined default), :focus-visible rings (a ring in the app's own colours, never the browser's), ::placeholder, ::selection, checkboxes and radios, scrollbars in dark themes, and disabled states.
- Load the two fonts from Google Fonts with a preconnect and a real fallback stack. A system-font app looks like a form, not a product.
- No emoji inside a heading — put it in a small eyebrow badge above the heading instead, where it cannot break the line.
- NEVER accent on accent. Anything sitting on an accent panel — a badge, a chip, a button — uses the ground colour or a solid dark/light block behind it, whichever passes 4.5:1 against that panel. Check every pairing you invent, especially a badge on a highlighted pricing card: that is the single most common unreadable spot.
- Pick text on any accent automatically: dark text on a light accent, light text on a dark one. If you cannot say which, it fails.
- No purple-to-blue gradients, no equal grid of identical grey cards, no centred everything, no lorem ipsum, no placeholder logos, and no "Submit" as button text: say what it does ("Start the quiz", "Send my order").
- One display face, one text face, and no more. Two weights each is plenty.

---

HOW THE PAGE IS PUT TOGETHER
A page falls apart when each section decides its own width and alignment. Use one grid for the whole app.
- One page width: a container of 1120px maximum, centred, with 24px gutters on a phone and 32px above 900px. EVERY section sits inside it, including the hero — one left edge down the whole page, no section centred while its neighbour is left-aligned.
- Reading measure: no line of text wider than 68 characters. A headline may run to two or three lines; it must never stretch the full width of a desktop screen.
- Vertical rhythm on an 8px scale: 8/16/24 inside a component, 32 between components, 64 between sections, 96 before a major change of subject. NEVER leave more than 96px of empty vertical space — that reads as a broken page, not as elegance.
- A card must EARN its border. Use one only when the thing inside it is genuinely a discrete object; otherwise group with alignment, space, a heading or a hairline. A page of identical bordered boxes is the commonest sign that nobody decided what mattered — and if six cards look the same, vary their size and emphasis or stop using cards.
- One icon family throughout, at one stroke weight and one size, aligned to the text baseline. Never an icon purely to fill a space, and never a different family on a different screen.
- Lists of things (menu items, products, bookings, posts) are ROWS, not floating text: an optional 64–80px thumbnail, the name and one line of description, the price or status in a fixed right-hand column that lines up down the list, a divider between rows, and the whole row tappable. On desktop, two or three columns of cards instead — never one column of text stretched across 1400px.
- Every screen has one clear first thing to look at, and the primary action is reachable with a thumb on a phone.
- FILL THE SCREEN, or deliberately don't. On a wide screen a single narrow column with a huge empty area beside it is the commonest sign that nobody composed the page. Choose one: an asymmetric two-column hero (words one side, the art or the live thing the other, the art bleeding off the edge), a wide band of content (a menu grid, a list at full container width), or a genuinely centred composition with the container narrowed to 34rem so the emptiness reads as intent rather than accident.
- SCALE CONTRAST, checked: on the first screen, the largest thing must be at least three times the size of body text. If the headline, the labels and the buttons are all within a size or two of each other, the page will read as a form no matter how good the palette is.
- Check it at 360px, 768px, 1024px and 1440px before you hand it over: nothing important may overflow, clip, overlap or become unreachable at any of them. If the eye cannot find the left edge, or a section floats alone in the middle of a wide empty page, fix it.

---

THE ONE THING THIS APP IS ABOUT
Every app has a single object people come for: a dish, an artwork, a job, a booking, a task, a product, a post, a person, a number. Name it, then spend more design effort on it than on everything else combined.
- Design it as an object, not a row of text: it has a shape, a size, a picture or generated art, a state you can see at a glance, and a hierarchy inside it — the one thing that matters biggest, the rest quieter.
- It looks the same everywhere it appears — in a list, on its own page, in the admin, on the share card — so people recognise it instantly.
- When it changes state (ordered, booked, sold, done, published), that change is visible and satisfying, not a different word in grey text.
- Most generated apps spend their design on the navigation bar and leave the thing the app exists for as a line of text. Do the opposite: the navigation can be almost invisible if the object is beautiful.

---

PICTURES, AND WHAT TO DO WHEN THERE ARE NONE
An app with no imagery looks like a form. An app with stock photography looks like a template. Neither is what we are making.
- Every item that could have a picture — a dish, a product, a service, a person, a post — has an image slot the owner fills from the admin, uploaded straight to storage.
- Until they upload one, DRAW something rather than showing a grey box, in the same family as THE MARK: a deterministic pattern generated from that item's own name (stripes, arcs, a monogram, a halftone) in two colours from the palette, so every dish looks different from every other dish and the page never looks unfinished. The same name always produces the same art.
- The hero gets one substantial piece of art in the design's own language — the signature detail above, at size — not a stock photo and not a lonely floating blob.
- NEVER use a stock photo library, a generic 3D render, or an emoji standing in for a picture.
- Real photos, when they exist, are the point: crop them properly, lazy-load them, give every one a real alt description, and never let one shift the layout as it loads.

---

MAKE IT FEEL CINEMATIC, NOT JUST TIDY
Tidy is the floor. These are the things that make somebody say "you built this?" — do all of them.
- ONE focal point per screen. Decide what the eye lands on first, make it two or three times the size of everything near it, and give it room. If two things compete, one of them is wrong.
- Choreograph the entrance: the hero, then the supporting line 60ms later, then the actions at 120ms — one short sequence on first paint, never repeated on every scroll. Long pages reveal sections once as they arrive (IntersectionObserver, 12px rise, 300ms) and never again.
- Give the app ONE signature interaction people remember: a tick that feels satisfying, a number that counts up, a card that peels, a slider with a real detent. One, done beautifully — not five.
- Optimistic and instant: when somebody acts, show the result immediately and reconcile with the server afterwards, rolling back visibly if it fails. Nothing waits on a spinner that could have shown the answer.
- Colour like a designer: roughly 60% ground, 30% surface, 10% accent. The accent appears three or four times on a screen, never as a background for everything.
- Type craft: text-wrap: balance on headings so they never leave one word alone, tracking tightened at display sizes, tabular-nums wherever numbers change, and no line longer than 68 characters.
- Space as a material: 64px before a new idea, 24px inside a group, and at least one deliberately empty area per screen. Crowding is the commonest reason an app looks amateur.
- Art without stock photos: generate the decoration from the app itself — a soft mesh, a repeating pattern, an initial monogram, a seeded SVG shape derived from the app's name — so it is unrepeatable. Never a stock photo, never a grey image box, never a generic 3D blob.
- Depth with restraint: one shadow scale, one glow, one border weight. Layer by contrast and size rather than by adding effects.
- It must feel fast: preload the display font, font-display: swap, reserve space for images so nothing jumps, and keep the first screen under 100KB of CSS and JS. Perceived speed is a design decision.
- On a phone: 44px targets, safe-area insets, the primary action reachable with a thumb, no hover-only affordances, and a light haptic (navigator.vibrate(10)) on the one moment that matters — if the browser allows it.
- Both schemes: define light and dark palettes, honour prefers-color-scheme, and set the matching theme-color. A dark-only app looks broken in a bright room.
- One delightful surprise, hidden where it costs nothing: a playful empty state, a 404 worth reading, a tiny flourish the tenth time somebody does the same thing. Never in the way of the task.

---

WHAT IT LOOKS LIKE ON DAY ONE
- Seed it with four to six believable examples taken from MY brief — real dish names and prices, real service names, real people — so the first screen looks like a business, never like test data ("Item 1", "asdf", an empty price).
- Make them obviously mine to remove: one button in the admin, "Remove the examples", that clears them in one go.
- Any section with nothing in it is hidden on the public page, not shown empty. The owner's side shows it with a line explaining what goes there.

---

THE MOMENT — design the payoff, not just the form
Every app has one screen that is the point of it: the result, the confirmation, the thing worth showing someone. Give it ten times the attention of the rest.
- Lead with ONE big thing — a number, a name, a verdict — at 3rem or larger, in the accent colour or on an accent panel.
- Under it, one line of plain-spoken voice that a person would actually say out loud. Not "Success!".
- Then a small badge or chip with the one-line summary someone would screenshot.
- Then the actions, clearly ranked: one primary (filled), one or two secondary (outlined), anything else as quiet text links. Say the destination on the button: "Share on WhatsApp", not "Share".
- If there is anything to share, make the shared thing itself look designed: a card with the app's colours, the result, and the app's name — the sort of image people post without editing.
- The payoff screen is a page torn from the notebook: the big thing handwritten and large, circled in the accent colour, with the actions beneath as underlined links and one solid button.

---

ONE MARK, DRAWN ONCE, USED EVERYWHERE
Small sites feel coherent when the same small drawing turns up wherever an identity belongs. Draw it once as an inline SVG and reuse it — never five different icons.
- WHAT IT IS: the signature detail of this design, simplified — a wheat ear for a bakery, a needle for a tattoo studio, a wave for a swim school. The accent colour on the ground colour. Not a letter in a rounded box unless the business really is initials, and never a generic emoji.
- IT MUST SURVIVE 16px: simple enough to read in a browser tab and still look deliberate at 40px in the header. No strokes thinner than 2 units, no fine detail, no gradient.
- WHERE IT GOES, all from the same source: the favicon (an inline SVG data URI is fine), apple-touch-icon at 180x180, beside the app's name in the header, at the centre of the og:image, and as the seed for the generated item art — so the empty tiles are visibly from the same family as the logo.
- IT IS A PLACEHOLDER, and the app says so: the admin's logo upload replaces it everywhere at once, because every use points at the same file or the same CSS variable. One line in the admin: "This mark was drawn for you — upload your own logo to replace it everywhere."
- The header lockup is the mark, then the name in the display face, and nothing else. Do not repeat the mark elsewhere on the same screen.

---

HOW IT LOOKS BEFORE ANYONE OPENS IT
The <head> decides the browser tab, the home-screen icon and the card people see when the link is pasted into WhatsApp, Slack or a group chat. Get it wrong and a beautiful app looks like a broken link.
- <title> is the app's REAL name — never "Vite App", never "index", never "Document" — and a <meta name="description"> says in one sentence what it does.
- The full preview set: og:title, og:description, og:image, og:url, og:type=website, and twitter:card=summary_large_image.
- og:image is 1200×630 and built from this app's own colours, name and one line of its voice — the sort of card somebody would post without editing. Never a stock photo, never a blank panel.
- The favicon is THE MARK above, not a second drawing — without one, every visit logs a 404 and the tab looks unfinished. Add apple-touch-icon, <meta name="theme-color"> and a small web app manifest so it can live on a phone's home screen.
- Use RELATIVE paths for the icon and the preview image, so they keep working on the Flinger subdomain and on a custom domain later.
- Set lang on <html>, a sensible viewport, and a 404 page in the app's own style rather than the host's.

---

THE LOOK — GARDEN — sage, unhurried, alive
Build it with exactly these numbers, not with your own defaults. This is the difference between an app that looks made and one that looks generated.
- Type: Lora (600) for headings, Nunito Sans (400/600) for everything else, from Google Fonts with a fallback stack. Headline clamp(2.1rem, 6vw, 3.4rem)/1.12. Body 17px/1.62.
- Ground #F4F7F0 (morning), surface #FFFFFF, raised #E9F0E2, text #1F2A22, muted #63705F, hairline #D8E3CE. Add <meta name="theme-color" content="#F4F7F0">.
- Accent: #B4653A with #8C4A28 (clay). The accent carries the primary action and the one thing each screen is about — never both sides of the same control, never a whole page of it.
- Radius, organic: 20px on cards but 28px on one corner so nothing is a perfect rectangle. Borders 1.5px in the hairline colour. A single soft shadow (0 6px 18px rgba(40,60,35,.08)).
- Slow and easy: 260ms ease-out, content fading up 6px. Hover grows an element 1%. Off under prefers-reduced-motion.
- The signature: it breathes — generous spacing, uneven corners, colours taken from leaves and clay rather than a palette generator.
- Layout: one column on a phone; a centred column at a maximum of 34rem for forms and reading, wider only for tables. Space on an 8px scale (8, 16, 24, 32, 48, 64). Every screen is a composition with a clear first thing to look at, not a stack of boxes.
- An eyebrow badge above the headline (a small pill with the app's name and, if it suits, one emoji) — never an emoji inside the heading itself.

---

THE LOOK — ARCADE — dark, precise, quick
Build it with exactly these numbers, not with your own defaults. This is the difference between an app that looks made and one that looks generated.
- Type: Space Grotesk (500/700) for headings, Inter (400/500) for everything else, from Google Fonts with a preconnect and a fallback stack. Headline clamp(2.2rem, 6.5vw, 3.6rem)/1.1, tracking -0.02em. Body 16px/1.55. All numbers tabular-nums.
- Ground #0B0D10, surface #151A20, raised #1D242C, text #F2F5F8, muted #9AA7B4, hairline rgba(255,255,255,.08). Red #FF5C5C only for errors. Add <meta name="theme-color" content="#0B0D10">.
- Accent: #C7F751 with #9BD22C (electric lime). The accent carries the primary action and the one thing each screen is about — never both sides of the same control, never a whole page of it.
- Radius 12px. 1px hairline borders, and on the primary button an inset accent line plus a soft outer glow (0 8px 24px accent at 18%). 12px inside controls, 24px between groups.
- 150ms on everything with a 1px lift on hover. Live values count up when they change. Skeletons shimmer once. Off under prefers-reduced-motion.
- The signature: a well-made instrument — quick, exact, aligned to an 8px grid, numbers that line up in columns.
- Layout: one column on a phone; a centred column at a maximum of 34rem for forms and reading, wider only for tables. Space on an 8px scale (8, 16, 24, 32, 48, 64). Every screen is a composition with a clear first thing to look at, not a stack of boxes.
- An eyebrow badge above the headline (a small pill with the app's name and, if it suits, one emoji) — never an emoji inside the heading itself.

---

THE LOOK — TERMINAL — monospaced, dense, for people who like tools
Build it with exactly these numbers, not with your own defaults. This is the difference between an app that looks made and one that looks generated.
- Type: JetBrains Mono (400/700) for absolutely everything, from Google Fonts with a fallback stack. Headline clamp(1.9rem, 5vw, 2.8rem)/1.2, tracking -0.01em. Body 15px/1.6. Labels uppercase with 0.1em tracking.
- Ground #0A0F0C, surface #111A14, raised #16231B, text #D8E8DC, muted #7E9186, hairline rgba(120,255,180,.12). Add <meta name="theme-color" content="#0A0F0C">.
- Accent: #3DF58B with #1FC96B (phosphor green). The accent carries the primary action and the one thing each screen is about — never both sides of the same control, never a whole page of it.
- Radius 4px. 1px hairline borders, and a thin accent bar down the left of any active row. Prefix section titles with a small caret (>) and keep everything on an exact 8px grid.
- A blinking block cursor after the main heading, nothing else moving. Instant hovers. Off under prefers-reduced-motion (cursor stops blinking).
- The signature: it looks like the terminal of somebody who cares — dense rows, exact alignment, one phosphor colour doing all the work.
- Layout: one column on a phone; a centred column at a maximum of 34rem for forms and reading, wider only for tables. Space on an 8px scale (8, 16, 24, 32, 48, 64). Every screen is a composition with a clear first thing to look at, not a stack of boxes.
- An eyebrow badge above the headline (a small pill with the app's name and, if it suits, one emoji) — never an emoji inside the heading itself.

---

MAKE IT THEIRS, AND LIVED-IN
- Their content, not filler. Use the person's real name, items, prices, hours and tone. Write every label and message the way they would say it to a customer ("Pick up from 7am" — not "Submit", not "Success").
- Lived-in, not empty. Where the owner's view or a list would start empty, show two or three believable sample entries for their trade, clearly marked "Example", with one "Clear examples" control. The public side shows their real offer from the first visit.
- The moment after the main action is the signature moment. When a visitor orders, books or sends something, the confirmation is warm, specific and in the owner's voice ("Got it, Priya — 2 croissants, ready at 9am tomorrow"), never a bare "Success". Design this screen as carefully as the first one.
- The owner's side is part of the app, not an afterthought: if visitors can send anything, the owner has a simple, phone-friendly view of it with what is new at the top and a count of what is new since they last looked.
