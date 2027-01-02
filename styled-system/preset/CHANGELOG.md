# @likec4/style-preset

## 1.62.1

### Patch Changes

- [#3731](https://github.com/likec4/likec4/pull/3731) [`04193bb`](https://github.com/likec4/likec4/commit/04193bbf2d8f12e0d2c19089d63042a3ae3183c7) Thanks [@moamen-ui](https://github.com/moamen-ui)! - Links to elements and views in node descriptions on the canvas are shown as plain text instead of looking like clickable links. Fixes [#3729](https://github.com/likec4/likec4/issues/3729).

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - Faster pan of large diagrams when they are zoomed out.

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - Labels, dashes, shadows and buttons of large diagrams stay visible while panning.

- [#3693](https://github.com/likec4/likec4/pull/3693) [`cc37c37`](https://github.com/likec4/likec4/commit/cc37c376863a22c431b079a7b7d10fde53cd2f22) Thanks [@davydkov](https://github.com/davydkov)! - Dark theme is a step darker and calmer: the canvas is `[#161616](https://github.com/likec4/likec4/issues/161616)`, panels are `#1e1e1e` with a hairline border, and text uses three soft steps instead of near-white, and a soft vignette darkens the edges of the canvas. In light theme the canvas gets a faint gray (`#f7f7f8`) so white panels stand out.
  
  Semantic color tokens are reorganized into role groups — `surface`, `text`, `border`, `accent`, `control`, `status` and `mark` — and every color token now has a description of where to use it. Old names such as `primary.*`, `likec4.panel.*`, `highlight.*`, `disabled.*` and `likec4.tag.*.bg` keep working as deprecated aliases.
  
  Typography and surfaces get the same treatment. New text styles by role — `pageTitle`, `sectionTitle`, `body`, `control`, `caption` and `count` — carry their color, so a role looks the same everywhere. New layer styles `surface.canvas`, `surface.panel` and `surface.popover` define the three surface levels (a panel drops its shadow when marked `data-docked`), and the new `button` (default, accent, light) and `listItem` recipes give buttons and list rows one look. Size-based and uppercase text styles (`dimmed.*`, `xs`…`xl`, `fieldLabel`, `eyebrow`) and the `likec4.panel` / `likec4.dropdown` layer styles are deprecated.
  
  Mantine components follow the same tokens: dimmed and bright text, errors, disabled states and everything in the primary color (switches, checkboxes, tabs, filled and light buttons) now use the LikeC4 text, status and accent colors.
  
  Colors were tuned for contrast: secondary text, links, filled buttons on hover and status badges now meet WCAG AA in both themes, input borders are clearly visible, the selected row stands out from the hovered one, and warning is amber so it no longer reads as an error. Dark mode text is a little brighter and menus are a step lighter than panels.

## 1.62.0

### Patch Changes

- [`238cd87`](https://github.com/likec4/likec4/commit/238cd877182905cc035921ce3fdb8a328093dd91) Thanks [@davydkov](https://github.com/davydkov)! - A long relationship technology no longer makes the edge label very wide. It is shown on one line, cut with an ellipsis at the label's maximum width, and the full text appears on hover. In the relationship details popover, a long title or technology wraps instead of overflowing.

- [#3644](https://github.com/likec4/likec4/pull/3644) [`37aaee7`](https://github.com/likec4/likec4/commit/37aaee758216de8f6559a8dcd1240f9e149bffce) Thanks [@davydkov](https://github.com/davydkov)! - LikeC4 styles now use Panda CSS 2. If you run Panda yourself with `@likec4/style-preset`, upgrade to Panda 2 and add `@pandacss/preset-base` to `presets` — v2 no longer injects it for you.

- [`c05f75f`](https://github.com/likec4/likec4/commit/c05f75f3c9063793a8f593eee23d1e7641305699) Thanks [@davydkov](https://github.com/davydkov)! - Search and navigation panel polish:
  
  - Search results get a clearer look: a light highlight on hover and an accent on the focused result. Workspace search uses the same style.
  - Search keeps its state when you navigate between views. It is reset when you switch to another project. An error in search no longer breaks the whole diagram.
  - In the navigation panel, clicking a folder in the breadcrumbs toggles the views list, and search also matches the folder path of a view.

- [#3695](https://github.com/likec4/likec4/pull/3695) [`9a784d3`](https://github.com/likec4/likec4/commit/9a784d3796e6a0fb941071e7b09e6f215ea46b7a) Thanks [@davydkov](https://github.com/davydkov)! - The dynamic view walkthrough now always uses the step outline, in both the Diagram and the Sequence variant. The outline shows the steps, the notes of the current step and the nested flows. The old walkthrough controls in the top bar (Stop, Previous, step counter, Next), the separate notes panel and the orange frame for parallel steps are gone. The `likec4.walkthrough.parallelFrame` color token is removed.

## 1.61.1

### Patch Changes

- [#3611](https://github.com/likec4/likec4/pull/3611) [`c90bb72`](https://github.com/likec4/likec4/commit/c90bb7220d7024baaae6b5ede93c4674f9031a84) Thanks [@mennafathy2](https://github.com/mennafathy2)! - Long words without spaces (file paths, URLs) in descriptions now wrap instead of being cut off at the right edge of the element details card. Fixes [#3198](https://github.com/likec4/likec4/issues/3198).

## 1.61.0

### Patch Changes

- [`cfa6975`](https://github.com/likec4/likec4/commit/cfa697584f1d7e5e66719569f88e24e092269080) Thanks [@davydkov](https://github.com/davydkov)! - Element details put the description first: technology, links and metadata move to a sidebar that can be resized or hidden (the layout is remembered), and element kind and tags move to the footer of the card. The card remembers its size after you resize it and stays inside the window when dragged; double-click its title or the resize handle to reset its size and position.
  
  The card header shows the element id; hover a part of it to highlight the path to that parent. When an element has a summary that differs from its description, the summary is collapsed above the description and expands on click.
  
  Metadata shows every value at once. Click a key or a value to find other elements with the same metadata. Search supports `meta:key` and `meta:key=value` queries.
  
  The style preset adds a `fieldLabel` text style for small all-caps field labels.

- [#3522](https://github.com/likec4/likec4/pull/3522) [`7ad6179`](https://github.com/likec4/likec4/commit/7ad6179551028a89e1766bf286992f3cdab76fcc) Thanks [@davydkov](https://github.com/davydkov)! - Links to elements and views in Markdown are shown as pills, and they are clickable wherever element details or navigation are enabled.
  Navigation panel: breadcrumbs animate as you navigate, and folders in them show a chevron. The view details window has a "Compare" button next to the "out of sync" badge. The Diagram/Graph switch is disabled while you edit or compare layouts, and editing is disabled in the graph mode.

- [#3492](https://github.com/likec4/likec4/pull/3492) [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f) Thanks [@davydkov](https://github.com/davydkov)! - Links to elements and views in Markdown (`[[cloud.api]]`, `[[view:index]]`) now work in diagrams. They show the element or view title (or your label) with an icon of its type, view links in a different color, and a preview card on hover or keyboard focus (title, kind, summary). In element details, relationship popovers, notes, view details, walkthrough and the sequence outline, a click (or Enter) on an element link shows that element in the details card, and a click on a view link opens the view. Broken links are dimmed and say what is missing. Inside diagram nodes, links are plain text, and they are not clickable when element details or navigation are disabled.

- [#3494](https://github.com/likec4/likec4/pull/3494) [`5d6ba6b`](https://github.com/likec4/likec4/commit/5d6ba6bc428fdbf6a224cdb2b65187ca162d8a45) Thanks [@davydkov](https://github.com/davydkov)! - Relationship labels are measured with the diagram font (IBM Plex Sans) during layout, so the space reserved for a label matches the rendered label exactly and labels no longer overlap or leave extra gaps. Long labels wrap by width into balanced lines instead of by character count.
  
  In the relationships browser and relationship details, labels are laid out together with elements: they no longer overlap each other, and every relationship goes through its label.
  
  Elements are measured the same way: an element keeps the width of its size and grows in height only when its title, technology and description do not fit. Technology is always shown on a single line.
  
  The style preset exports `EdgeLabelMetrics`, `ElementNodeMetrics` and `DefaultFontFamily` from `@likec4/style-preset/defaults`, the metrics used by both the label styles and the layouts.

- [#3366](https://github.com/likec4/likec4/pull/3366) [`250bd2c`](https://github.com/likec4/likec4/commit/250bd2c4ec45c5ee24c54844cf9a0bb64d653140) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - Model diffs in the UI, see [discussion #1192](https://github.com/likec4/likec4/discussions/1192):
  
  - Compare views: the view before and after the diff in one diagram, with added, removed and modified elements and relationships marked. Switch between as-is, changes and to-be modes in the playground, `likec4 start` and static builds (`likec4 build`). Vite plugin users get them from the `likec4:diffs` virtual module.
  - Playground: review the changes of each file before they are applied, and roll back an applied change.

- [`d1f5178`](https://github.com/likec4/likec4/commit/d1f51781912a64284403e707f734379699acc385) Thanks [@davydkov](https://github.com/davydkov)! - The style preset ships smaller CSS: it defines only the color tokens tags need, per default tag color: `likec4.tag.<color>.bg`, `likec4.tag.<color>.bg.hover`, `likec4.tag.<color>.border` and `likec4.tag.<color>.text`.
  
  `@likec4/core/styles` exports `isDefaultTagColor`.

## 1.60.0

### Patch Changes

- [#3289](https://github.com/likec4/likec4/pull/3289) [`2bf291e`](https://github.com/likec4/likec4/commit/2bf291e6deec01c679e62c881a394eb9a53c51cd) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Add `sizing` style property for elements. With `sizing fixed`, all elements of the same `size` are drawn with exactly the same width and height, regardless of title, description, icon or shape. Long titles and icons shrink to fit the element instead of making it grow. The default `sizing auto` keeps the current behavior, where `size` is the minimum size.
  
  ```likec4
  specification {
    element service {
      style {
        size small
        sizing fixed
      }
    }
  }
  ```

## 1.59.4

No changes in this release.

## 1.59.3

### Patch Changes

- [#3154](https://github.com/likec4/likec4/pull/3154) [`6546da5`](https://github.com/likec4/likec4/commit/6546da5b8f5e96ee2d73d6254e5fa8d8c0a63ec4) Thanks [@ckeller42](https://github.com/ckeller42)! - Preserve original colors for non-Bootstrap diagram icons, including bundled brand, cloud provider, and image-based icons. Fixes [#3153](https://github.com/likec4/likec4/issues/3153).

## 1.59.2

## 1.59.1

## 1.59.0

## 1.57.1

### Patch Changes

- [#2978](https://github.com/likec4/likec4/pull/2978) [`75e1510`](https://github.com/likec4/likec4/commit/75e1510def804bf9931bf222b03d1034e1181d04) Thanks [@farhan523](https://github.com/farhan523)! - Tags with custom hex / rgb colors now get an accurate text color derived from the background via APCA contrast, instead of the previous CSS-filter workaround. `TagStylesProvider` emits `--colors-likec4-tag-text` for all tags (custom-colored and named), and the `autoTextColor` variant is removed from the `likec4tag` recipe. `getContrastedColorsAPCA` is now exported from `@likec4/core/styles`. Resolves [#2143](https://github.com/likec4/likec4/issues/2143).

## 1.57.0

## 1.56.0

### Minor Changes

- [#2912](https://github.com/likec4/likec4/pull/2912) [`ace5b2e`](https://github.com/likec4/likec4/commit/ace5b2e5cd261f47bd2e93b6f495e2122ceef16d) Thanks [@Kiiv](https://github.com/Kiiv)! - Improve color palette used for element rendering to be more accurate with the color specified by the user. Fix https://github.com/likec4/likec4/issues/2101

### Patch Changes

- [#2918](https://github.com/likec4/likec4/pull/2918) [`37b1167`](https://github.com/likec4/likec4/commit/37b1167ced271433b6b087b3bf117c3dadb905df) Thanks [@davydkov](https://github.com/davydkov)! - Improve edge label readability and fix color token references

- [#2921](https://github.com/likec4/likec4/pull/2921) [`5f46082`](https://github.com/likec4/likec4/commit/5f460821526d851ef3bbf8be5a2bd749c2df6a8a) Thanks [@davydkov](https://github.com/davydkov)! - Update Mantine to 9.1.0. The `light` variant of Buttons, Alerts, and ActionIcons now uses solid colors instead of transparency.

## 1.55.1

## 1.55.0

## 1.54.0

## 1.53.0

## 1.52.0

## 1.51.0

### Patch Changes

- [#2681](https://github.com/likec4/likec4/pull/2681) [`41ff551`](https://github.com/likec4/likec4/commit/41ff551974838696fdf4adfcd92edc30afd245c5) Thanks [@davydkov](https://github.com/davydkov)! - fix [#2637](https://github.com/likec4/likec4/pull/2637) - LikeC4 tag color was broken

## 1.50.0

## 1.49.0

### Patch Changes

- [`f42c046`](https://github.com/likec4/likec4/commit/f42c046cd4bf1a3f4037cb2020268e729f018300) Thanks [@davydkov](https://github.com/davydkov)! - First iteration of element notes feature to diagrams

  - Add notes property to NodeModel for element annotations
  - Add enableNotes prop to diagram components for controlling notes display
  - Implement visual notes indicator with paper-like styling
  - Support notes in all node types (elements, deployment, sequence actors)
  - Add hover effects and animations for notes indicators

- [`e10ea04`](https://github.com/likec4/likec4/commit/e10ea04bd2119b83cbd4c625640e63cd6e3f2e96) Thanks [@davydkov](https://github.com/davydkov)! - Set fixed icon sizes for consistent rendering

## 1.48.0

### Minor Changes

- [`68c6bf2`](https://github.com/likec4/likec4/commit/68c6bf286536e39ec316db906a425e2bfc852a83) Thanks [@davydkov](https://github.com/davydkov)! - Add icon customization options

  - Add iconColor, iconSize, and iconPosition properties to element styles
  - Support icon positioning (left, right, top, bottom) in diagrams and layouts
  - Enable custom icon colors and sizes in element specifications

### Patch Changes

- [`c333592`](https://github.com/likec4/likec4/commit/c333592b6342dc4a726864e970c8056bc65fafa8) Thanks [@davydkov](https://github.com/davydkov)! - Fix compound node colors (based on element color and depth)

## 1.47.0

## 1.46.4

## 1.46.3

### Patch Changes

- [`667dd4b`](https://github.com/likec4/likec4/commit/667dd4ba32e22520370b8193803f1df1f16a8240) Thanks [@davydkov](https://github.com/davydkov)! - correct background color of element-details panel in dark mode
