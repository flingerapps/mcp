# Third-party work this skill points to, and the credit it is owed

Flinger's skill suggests these projects to the AI that builds an app. **None of their code is part of this skill.** Each one is
installed into a person's own app, under its own licence, while the app is written. Their names are here so the credit is kept
in one place; the licence links are in `reference/ui-libraries.md` and `reference/ui-toolkit.md`.

Flinger is not affiliated with, and not endorsed by, any of them. Their names are used only to say what an app was built with.

## Component libraries and tools (`reference/ui-libraries.md`)

| Project | By | Licence | What Flinger uses it for |
|---|---|---|---|
| [React Bits](https://reactbits.dev) (free library) | DavidHDev | MIT + Commons Clause | Animated text, backgrounds and effects in a person's own app |
| [Vengeance UI](https://www.vengenceui.com) | Ashutoshx7 | MIT | Animated React + Tailwind components |
| [Animate UI](https://animate-ui.com) | imskyleen | MIT + Commons Clause | Animated tabs, switches, accordions, toasts |
| [Motion Primitives](https://motion-primitives.com) | ibelick | MIT | Text effects, sliders, animated numbers |
| [Kokonut UI](https://kokonutui.com) (free library) | kokonut-labs | MIT | Animated components, AI-chat parts |
| [Bklit UI](https://bklit.com) | bklit | MIT | Charts |
| [Motion](https://motion.dev) and its AI kit | motiondivision | MIT | Hand-built interface motion; guidance for it |
| [Lenis](https://github.com/darkroomengineering/lenis) | darkroomengineering | MIT | Smooth scrolling |
| [GSAP](https://gsap.com) | Webflow | Standard "no charge" licence (30 May 2025 terms) | Scroll storytelling, only when `motion` cannot (see `ui-libraries.md` §3) |
| [Haikei](https://haikei.app) | its maker | Terms in its pricing FAQ | Generated SVG backgrounds |
| [3dicons](https://3dicons.co) | its maker | CC0 | 3D icons and illustration |
| [Uiverse](https://uiverse.io) (Galaxy repo) | uiverse-io | MIT | Small CSS pieces |
| [Uilora](https://www.uilora.com) (free components) | its maker | Its terms | React Native and Expo apps |

## Sources of direction and method (`reference/ui-toolkit.md`)

Design Taste (MIT), Better Design (MIT), Superdesign (MIT, its method only), Paper Shaders (Apache-2.0), UI Layouts (MIT),
Canvas UI (MIT + Commons Clause) and Trickle UI Kit (MIT). Their licences and conditions are listed next to each one there.

## Sources of ideas for Pilot's design review

We analysed the free, open-source [Impeccable](https://impeccable.style) skill (Apache-2.0, by Paul Bakaus) and wrote some review
rules from ideas in it, in our own words and code.

## How credit reaches the app and the person

- **In the app:** every library an app uses goes in that app's own `THIRD-PARTY.md` with its licence text. The skill checks it
  (`scripts/check_licences.py`).
- **Never** in an app's code, in a prompt handed to somebody else, or in anything the person is asked to publish.
