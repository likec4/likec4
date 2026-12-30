---
'@likec4/style-preset': patch
'@likec4/styles': patch
'@likec4/diagram': patch
---

Dark theme is a step darker and calmer: the canvas is `#161616`, panels are `#1e1e1e` with a hairline border, and text uses three soft steps instead of near-white, and a soft vignette darkens the edges of the canvas. In light theme the canvas gets a faint gray (`#f7f7f8`) so white panels stand out.

Semantic color tokens are reorganized into role groups — `surface`, `text`, `border`, `accent`, `control`, `status` and `mark` — and every color token now has a description of where to use it. Old names such as `primary.*`, `likec4.panel.*`, `highlight.*`, `disabled.*` and `likec4.tag.*.bg` keep working as deprecated aliases.

Typography and surfaces get the same treatment. New text styles by role — `pageTitle`, `sectionTitle`, `body`, `control`, `caption` and `count` — carry their color, so a role looks the same everywhere. New layer styles `surface.canvas`, `surface.panel` and `surface.popover` define the three surface levels (a panel drops its shadow when marked `data-docked`), and the new `button` (default, accent, light) and `listItem` recipes give buttons and list rows one look. Size-based and uppercase text styles (`dimmed.*`, `xs`…`xl`, `fieldLabel`, `eyebrow`) and the `likec4.panel` / `likec4.dropdown` layer styles are deprecated.

Mantine components follow the same tokens: dimmed and bright text, errors, disabled states and everything in the primary color (switches, checkboxes, tabs, filled and light buttons) now use the LikeC4 text, status and accent colors.

Colors were tuned for contrast: secondary text, links, filled buttons on hover and status badges now meet WCAG AA in both themes, input borders are clearly visible, the selected row stands out from the hovered one, and warning is amber so it no longer reads as an error. Dark mode text is a little brighter and menus are a step lighter than panels.
