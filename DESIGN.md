# LikeC4 design rules

The rules for UI in `packages/diagram`, `packages/likec4-spa` and `packages/vscode-preview`.
The source of truth for values is the Panda preset in `styled-system/preset`: every token, text style,
layer style and recipe there has a description of where to use it. This file explains how they fit together.

Goal: the app, the VS Code preview and an embedded diagram look like one product —
one shell around the diagram and one set of rules for everything inside it.

## Principles

When two rules conflict, the one higher in the list wins.

1. **The diagram is content, not the whole screen.** Navigation, search and details live in the shell around it.
   The canvas only holds what is tied to geometry: nodes, edges, their buttons and popups.
2. **Color carries meaning.** The interface is neutral gray. Color appears only for selection and focus,
   status, entity type, and the model itself (see [Color](#color)).
3. **One surface, one look.** A panel looks the same wherever it is. At most two floating levels on screen;
   a third one means navigation is needed, not another popup.
4. **Text is read, not decoded.** Sentence case, nothing below 11px, a small type scale with visible steps.
5. **Same parts, different assembly.** The app, VS Code and embeds are built from the same components.
   A host decides which parts to show and where, never how they look.
6. **Only tokens.** No raw px, hex or `fz={10}` in components. If a token is missing, add it to the preset
   with a description; do not work around it.

## Color

The interface is gray. Color appears for four reasons, and each has its own source:

| Why                    | Source                                                 | Examples                                          |
| ---------------------- | ------------------------------------------------------ | ------------------------------------------------- |
| Selection and focus    | the single accent, `accent.*`                          | current navigation item, focus ring, selected row |
| Status                 | `status.success / warning / danger`                    | view drift, diff changes, errors                  |
| Entity type (the sign) | element kind style from the model; fixed per view type | search rows, inspector title, relationship lists  |
| The model itself       | styles from the DSL                                    | nodes and edges on the canvas                     |

Never use color for decoration. A tag in the shell gets a colored dot or `#`, its background stays neutral.

### Token groups

Use semantic tokens only. Raw palettes (`mantine.colors.*`, `likec4.accent.N`, `--mantine-color-*`)
belong in the preset, not in components.

| Group     | Use for                                                                                                                                                                                           |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `surface` | backgrounds by level: `canvas`, `default` (panel), `popover`, `sunken`, `field`, plus `hover`, `selected`, `disabled`, `code`, `backdrop`                                                         |
| `text`    | text by emphasis: `display`, `heading`, `default`, `bright`, `dimmed`, `subtle`, `disabled`, `link`                                                                                               |
| `border`  | lines: `subtle` (hairlines, panel edges), `default` (cards, dividers), `strong`, `field` (input boundary, ≥3:1), `focus`, `disabled`                                                              |
| `accent`  | selection and the main action. Two variants with the same roles: `filled` and `light`, each with `DEFAULT`, `hover`, `active`, `text` (+`hover`), `border`                                        |
| `control` | neutral colors of anything clickable (buttons, tabs, toggles, list rows): `control` is the "on" fill, `control.hover` (= `surface.hover`), `control.text` (+`hover`, `disabled`)                  |
| `status`  | `success`, `warning`, `danger`, each with `filled` and `light` (+ `text` on each); `warning` also has `hover` on each                                                                             |
| `mark`    | search match highlight: `mark` (background) and `mark.text`                                                                                                                                       |
| `diagram` | canvas background and pattern                                                                                                                                                                     |
| `likec4`  | diagram-specific colors: tags (`likec4.tag`, `.hover`, `.border`, `.text`, per color `likec4.tag.<color>`), compare, diff; model objects in the UI (icons, refs): `likec4.element`, `likec4.view` |

All groups follow the Mantine-like naming of `accent`: the token itself is the background, `text` is the color
on it, states are suffixes (`hover`, `active`, `disabled`). There are no `fg` / `bg` names.

Mantine components get these tokens through `cssVariablesResolver` in
`packages/diagram/src/LikeC4MantineProvider.tsx` (text, dimmed, disabled, `variant="default"`, and the primary color
mapped to `accent`). When a token changes meaning, check that mapping too.

Mantine component styles are overridden by slot recipes `mantine*` in `styled-system/preset/src/slot-recipes/mantine/`
(classes `likec4-mnt-<component>`): dropdowns as `surface.popover`, input borders as `border.field`, `Title` by
`order` with `h1`–`h6`, `SegmentedControl` of size `xs` as tall as the buttons beside it, and so on. Slots are named after the component's Mantine Styles API, so a recipe call is
exactly what `Component.extend({ classNames })` takes; variants mirror props and the theme passes them from
`classNames: (theme, props) => recipe({ ... })`. The rules land in the `recipes` layer: above Mantine, below
`css()` in components, so a component can always refine the theme. Do not style Mantine internals with `css()`
in the theme. Menu items keep the hover color under the keyboard (`:focus`, `data-menu-active`) even when they
use the `listItem` recipe. The right section of a menu item (a hint, a shortcut) is a `caption`.

### Contrast

Text pairs meet WCAG AA (4.5:1) in both themes; input borders, focus ring and status marks meet 3:1.
When you add or change a color, measure it on the surfaces it actually sits on.

- Hover and the "on" fill (`surface.hover`, `control`) are translucent in both themes, so they show on any surface.
- Selection (`accent.light`) is a visible step above hover. Where the other rows are 400 (the `listItem` recipe,
  the tabs of the top bar) it is also marked by weight 500; the rows of the docking shell are 500 already, there the
  fill and the accent text mark it.
- Secondary text on `accent.light` uses `accent.light.text.dimmed`: `text.dimmed` is below 4.5:1 there.
  An activated `listItem` maps `text.dimmed` to it, so a `caption` inside the current row needs no override.
- Icons of model objects (`likec4.view`, `likec4.element`) take the color of an activated `listItem`:
  a violet or blue icon on the accent fill reads as two competing colors. Other rows keep the icon color.
- Filled states go darker on hover and press (`accent.filled` → `.hover` → `.active`), so white text keeps its contrast.
- Warning is amber, danger is a darker red than the red and tomato tags.
- Tag text colors are not yet tuned for contrast (known gap).

Old names (`primary.*`, `likec4.panel.*`, `highlight.*`, `disabled.*`, `text.non-essential` and others) are
deprecated aliases. Do not use them in new code; the IDE shows the replacement in the token description.

### Dark theme

The canvas is `#161616`, panels `#1e1e1e` with a hairline border, popovers a step lighter (`#242424`) because a
shadow does not read on a dark background. Insets (`surface.sunken`, `#1a1a1a`) go the other way, darker than the
panel, so a sidebar or a tab bar inside a card reads as recessed, not raised.

Text never uses pure white: three steps, `text.heading` (`#d4d4d4`), `text.default` (`#c4c4c4`, 9.6:1 on a panel)
and `text.dimmed` (`#8c8c8c`, 5.0:1 on a panel, 4.6:1 on a popover). `text.dimmed` sits a clear step below
`text.default`, as in the light theme, so a description reads apart from its label; it is the darkest gray that
still passes AA on a popover. `text.subtle` (`#696969`) is below AA and only for what the user need not read.
The dark theme stays deliberately calm: body text is below the APCA body threshold (Lc ≈ 69), by choice.

## Surfaces

A component picks a surface level, not individual properties. Use the layer styles:

| Layer style       | What                                           | Border                      | Radius | Shadow                               |
| ----------------- | ---------------------------------------------- | --------------------------- | ------ | ------------------------------------ |
| `surface.canvas`  | diagram canvas, page background                | none                        | 0      | none                                 |
| `surface.panel`   | side panels, inspector, panels over the canvas | 1px `border.subtle`         | 9px    | soft; none when marked `data-docked` |
| `surface.popover` | menus, view browser, link previews             | 1px `border.subtle`         | 10px   | one; dark: also a lighter fill       |
| `surface.sunken`  | an inset inside a panel, darker than it        | `surface.sunken.border`     | —      | none                                 |
| `surface.field`   | inputs and field-like boxes                    | form inputs: `border.field` | —      | none                                 |

- No glow and no backdrop blur on panels.
- The top bar is not a panel: logo, tabs and buttons sit directly on the canvas. The walkthrough bar,
  which takes the place of the tabs, is a panel: it is read while the diagram moves under it.
- Floating panels keep an 8px gap from the screen edge and from each other.

### Canvas vignette

The canvas gets a soft vignette (`gradients.canvas.vignette`) only when the host marks an ancestor with
`data-likec4-vignette`. The app does this for its view pages. Embedded diagrams, exports and transparent
backgrounds never get it.

## Typography

The font is IBM Plex Sans. Text styles are roles: pick the role, not a size. Each role carries its color,
so `textStyle: 'caption'` looks the same everywhere. Set `color` next to it only to deviate; it always wins,
because text styles live in the lower `compositions` layer.

| Text style     | Size / weight            | Color          | Where                                                   |
| -------------- | ------------------------ | -------------- | ------------------------------------------------------- |
| `pageTitle`    | 26px / 500               | `text.display` | page title                                              |
| `sectionTitle` | 18px / 500               | `text.heading` | page section, inspector and panel title                 |
| `body`         | 14px / 400               | `text.default` | main text, descriptions, field values                   |
| `control`      | 13px / 400               | `text.default` | controls; used by the recipes below (`button` sets 500) |
| `caption`      | 12px / 400               | `text.dimmed`  | captions, metadata, paths, field labels                 |
| `count`        | 11px / 500, tabular nums | `text.dimmed`  | numbers in counters only                                |

- Two weights: 400 for what is read, 500 for titles and for what is clicked. No 600 in the shell.
- In the docking shell everything that is clicked is 500: buttons, inline buttons, chips, the switches of a dock, and
  the rows of lists, single-line ones too (views, elements, relationships; `RowLink` and `RowButton` set it). A caption
  or a meta inside such a row stays 400. One exception: the tabs of the top bar, where only the current tab is 500,
  as its weight tells it from the others. Do not set the weight on a row where it is used: a list that looks lighter
  than the others is a bug of its row component.
- No uppercase. Hierarchy comes from color and size, not from capitals.
- 11px words are only for the change tags of the diff and drift lists (`ChangeTag`: "added", "removed", "label"):
  `caption` with `fontSize: 'tiny'` at 500, in a bordered 18px box, the text half a pixel above the middle.
  At 12px they outshout the 13px titles of their rows, at 400 they get lost.
- A key of the keyboard, as a hint, is a `Key` (`packages/likec4-spa/src/next/ui/keys.tsx`), not Mantine's `Kbd`:
  an 18px cap on `surface.sunken`. A key with a sign (an arrow, Enter, ⌘) shows it as a 12px icon, not as a glyph of
  the font; another key shows its name (`Tab`, `Esc`) as a `caption` at 500. Keys pressed together are caps side by side.
- An inspector in a dock starts with a `caption` that says what it shows (`Element`, `Element view`, `3 relationships`),
  on the line of the buttons of the dock. The title is under them, on the whole width. Both stay in sight while the rest
  scrolls under them (of a relationship, its buttons too).
- Under the title of an inspector of an element, a deployed instance or a deployment node is its identifier
  (a `caption`), in a dock and on the expanded page. Its kind is not there: it is the first of its facts.
- A field is a `Fact` in a `FactList`: its label is `caption`, in small letters (`technology`, `deployed to`); a value
  that is only text is `FactText` (14px / 500); where there is none it says `empty` in `text.subtle`, quieter
  than the label. Tags are a field (`tags`), not a row of their own. A dock leaves out the technology and the tags
  that an element has not; the expanded page shows them as `empty`, as a relationship does.
- A description to read (`InspectorDescription`) follows the title above it, by the mode and not by the width:
  15px under the 18px title of a dock, 16px under the 26px title of the expanded page. Line height 1.55,
  lines of about 75 characters on the page. Its headings are always smaller than that title.
- Markdown content keeps the weights of its recipe (headings 600, `strong` 550): there a heading may be
  the size of the text, and only its weight tells it.
- `h1`–`h6` are for markdown. The size-based and uppercase styles (`dimmed.*`, `xs`…`xl`, `fieldLabel`,
  `eyebrow`, `likec4.panel*`) are deprecated.
- `--md-scale` is only for markdown on nodes; the shell uses whole sizes.
- Headings of the `markdownBlock` recipe are steps over the size of its text (h1 1.476 … h6 1.067), with a line height
  of 1.25 and more space above than below. Under a title of its own (the expanded inspector) the host sets
  `--md-h1`…`--md-h6` on an ancestor, so that no heading of the text is as large as that title.
  Its line height is the theme's, unless the host sets `--md-line-height` (a description to read: 1.55).
  Links in it are underlined, quietly: a link in a text is not told by its color alone.

## Components

Recipes compose a text style with a layer style and add sizes. Prefer them over hand-made styles.

- **`button`** — every button in the shell: panel actions, toolbar buttons, tabs.
  Variants: `default` (no fill until hover), `accent` (the main action, at most one per screen),
  `light` (secondary emphasis, an active filter), `outline` (the default with a `border.default` border, for the
  secondary actions beside an accent one), `sunken` (a `surface.sunken` fill; a hairline in light only, for a
  trigger that opens a search or a picker, like ⌘ + K). Sizes `sm` (24px) and `md` (28px), `iconOnly` for square buttons.
  The label and the icon are centered by flex, with no optical lift: lifted by 1px they read high on filled buttons.
- **Expanded inspector** — a page in place of the diagram, for an element, a deployed instance or a deployment node.
  The parents of what it shows are a `caption` line above the title, each a link. Before them an arrow goes back
  to the element the page showed before (it came from one by a link or by the search). The way back to the view is
  after the tabs, and the button in its top right corner collapses the page into the dock again. The parents, the title
  and the actions stay in sight while the page scrolls under them. On the page of an element they end with its sections
  (`SectionTabs`: buttons with their counts, a line under them): a click scrolls to the section, and the section
  that is read is the current one, told by its bright text among dimmed ones, with no fill: the fill is only under
  the pointer. They follow the order of the page, and leave out what the element has not. From 720px of its width
  the description is the column to read, and the facts with the links stand beside it on the right (260px);
  narrower, and in a dock, they follow each other.
- **Doc** — a markdown file in place of the diagram, between the docks. The background is plain, `surface.canvas`: the dots
  and the vignette are only of the diagram. The docks beside it lie flat, on the same fill, with no border and no shadow;
  an inspector that floats over the text stays a panel. The path is a `caption` above the text, a column of 68ch, 16px,
  headings of 26 (the title), 22, 20 and 18px. The way back to the view is after the tabs, as for the expanded inspector.
- **Steps of a walkthrough** — the left dock shows all steps, or only the card of the current one: then the dock is
  as tall as the card, and the diagram is seen under it. An `outline` button in its first row leads to the other one
  and says so, `Only this step` or `All steps`; the choice is kept for all tabs. A single card names the next step
  beside `Next`.
- **Editing in the inspector** — while the diagram is edited, an inspector in a dock of a node of the view ends its head
  with two tabs, as the left dock has: `Edit styles`, the first each time the editing starts, with the styles alone,
  and `Details` with all the rest. The tab stays while other nodes are picked. The expanded page has no such tabs.
  Of the view itself its title and its tags become fields on `surface.field`, where they are shown otherwise.
  A changed one has `Apply` (accent) and `Revert` (outline) under it: nothing is written to the source before `Apply`,
  or Enter in the title.
- **`listItem`** — a row of any list: search results, elements, views, relationships. Sizes `sm` and `md`.
- **`inlineButton`** — a name or a value in the text that acts. It takes the font of the text around it, so set only the font
  beside it: `color` and `textStyle` win over the recipe, and its hover is lost. `dimmed` is quiet until it or the row around it
  (`group`) is hovered.

A button that does not fit the recipe (a tab, a custom toggle) starts from the **`unstyledButton`** pattern
(`<UnstyledButton>` in JSX), never from a bare `<button>`: the pattern drops the browser look (border, padding,
background, native appearance), and the `button` recipe starts from the same reset. Give it a layer style for the
surface, `<UnstyledButton layerStyle="button.default">`. The pattern resets background, color and font only when
no style sets them, because atomic styles win over layer and text styles. Pass the layer style to the pattern
itself, not through a `styled()` wrapper or a `css()` class: there the pattern cannot see it, and its transparent
background hides the layer style's fills.

The "on" state — a pressed toggle, the current tab, the selected row — is set with an attribute, not a class:
`aria-pressed`, `aria-selected`, `aria-current`, or `data-selected` / `data-current` / `data-activated`.
Recipes and layer styles react to it through the `_activated` condition: the variant's active fill, and weight 500
on rows of the `listItem` recipe (buttons and the rows of the docking shell are always 500).
A button that opens a menu is marked expanded (`aria-expanded`, which Mantine sets on its targets) while the
menu is open, and keeps the gray `control` fill.

Hover is the same everywhere in the shell: the fill `control.hover`, and the text goes bright (`control.text.hover`).
So a tab, a row, a tool and a name in the text answer the pointer alike, whatever their color at rest:

- What answers is the target itself. Captions and metadata inside a row keep their color, only its name goes bright.
- A name or a value inside text (an end of a relationship, a parent in the path of an element, a metadata value)
  has no padding, so its fill goes 3px past it as an outline: the `inlineButton` recipe.
  At rest it may be dimmed, or have a dotted underline when plain text beside it looks the same. Hover does not add
  or change an underline.
- Rows are `RowLink` and `RowButton` in `packages/likec4-spa/src/next/ui/rows.tsx`. The current row keeps its accent text on hover.
- Exceptions: in a switch with segments only the text goes bright, a fill there marks the segment that is on;
  a card changes its border; filled and warning controls go to the `hover` of their own color.

One accent point per list. In nested lists (a folder column next to its contents), the path is not a selection:
open folders are marked expanded (`aria-expanded` / `data-expanded`) and get the gray `control` fill; only the
current item is activated and gets `accent.light`. Never mark the current item with `accent.filled`: that is
the main action, not "you are here".
A tree is not a path: many of its rows are expanded at once, so an expanded row has no fill, its chevron tells it
(`packages/likec4-spa/src/next/elements-tree/ElementsTree.tsx`).

Shared components live in `packages/diagram` and are exported, so the app and VS Code build their shell from them.

## Styles in code

- Write styles as `styled.*` elements with style props or `css`, and name the parts that repeat:
  `const Section = styled('section', { base: { ... } })`. Do not put `className={css({ ... })}` on plain tags in new code.
- Lay children out with the patterns: `HStack` (a row, centered), `VStack` (a column, stretched) and `Wrap` (a row that wraps),
  with `as` for another tag: `<VStack as="ul" gap="1">`. Do not write `display="flex"` with `flexDirection`, `flexWrap` or
  `alignItems` on `styled.*` by hand. Both stacks have a gap by default, `Wrap` too: pass `gap="0"` for none.
  A button does not need it either: the `button` recipe is a centered row with a gap.
- Do not wrap a part of a slot recipe component in `styled()`, such as `styled(SearchPanel.Footer)`: typing it takes
  TypeScript minutes. Pass `className` with a `css()` constant from the same file.
- Do not pass a Panda styled component to `createLink`: comparing its props with the link options takes TypeScript over
  ten seconds. Pass a component with plain `<a>` props that renders the styled one, like `RowLink` in
  `packages/likec4-spa/src/next/ui/rows.tsx`.
- Add a class only when it can have an effect, even if its rules are guarded by a selector such as `:has()`:
  `className={showDrifts ? compoundHasDrifts : undefined}`. Do not remove such a condition as redundant.

If a typecheck suddenly becomes slow, run `tsc -p <config> --noEmit --tsBuildInfoFile <new file> --generateTrace <folder>`
and look for the longest events in `trace.json`. With an existing build info file, TypeScript skips the check.

## Motion

- When a mode opens (relationships, search, a description page), the diagram steps back:
  `translateZ(-260px)`, opacity 0.14, `blur(6px)`, `saturate(0.3)`, 450ms, `cubic-bezier(0.2, 0, 0, 1)`.
- The exit is asymmetric: the mode layer fades out in 150ms at once, the diagram returns after a 100ms delay.
- The relationships layers take the whole shell: the top bar, the left dock and the tools of the diagram hide
  while one is open, so nothing behind it can be changed. They keep their place, the diagram does not move.
- Use the `durations` and `easings` tokens (and the `transition` utility) instead of raw timings.
- List rows and menu items change hover and selection at once, without a transition: the pointer crosses
  many rows in a row, and fading fills make the list flicker.
- Buttons (`button` recipe) change hover and press at once too. The `transition` utility sets only
  duration and easing, so `transition-property` stays `all` and would also animate `transform`, which
  Motion owns: panel buttons with `layout="position"` would stretch while the panel resizes.
- Panning does not hide or restyle anything in the diagram: labels, buttons, icons, shadows and dashes stay,
  only animations pause (`_whenPanning`). Surfaces over the canvas (panels, popovers, search) may drop their
  shadow while panning.
- Small zoom hides what is too small to read (`_smallZoom`).
- Reduced graphics mode (`_reduceGraphics`) is on all the time, not only while panning: icons have no blend mode
  and no `drop-shadow`, HTML shapes have no transition (SVG shapes keep theirs). By default it is on for large
  diagrams that can be panned and have compounds, the `reduceGraphics` prop overrides this.

## Adding to the preset

- New color: add it to the matching group in `styled-system/preset/src/tokens-semantic/` with `value()`
  and a description of where to use it. A new group needs a reason none of the existing ones covers.
- Renaming: keep the old name as a deprecated alias (`alias()` for an exact match, `legacy()` when the
  replacement looks different), in `semantic-colors.deprecated.ts`.
- Run `pnpm generate` after any change in the preset.
- Update this file in the same change: a new, renamed or removed token group, text style, layer style, recipe
  or condition, or a changed rule, must be reflected here. The preset descriptions hold the values;
  this file holds the structure and the rules.
