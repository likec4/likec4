# @likec4/styles

## 1.62.1

### Patch Changes

- [#3693](https://github.com/likec4/likec4/pull/3693) [`cc37c37`](https://github.com/likec4/likec4/commit/cc37c376863a22c431b079a7b7d10fde53cd2f22) Thanks [@davydkov](https://github.com/davydkov)! - Dark theme is a step darker and calmer: the canvas is `[#161616](https://github.com/likec4/likec4/issues/161616)`, panels are `#1e1e1e` with a hairline border, and text uses three soft steps instead of near-white, and a soft vignette darkens the edges of the canvas. In light theme the canvas gets a faint gray (`#f7f7f8`) so white panels stand out.
  
  Semantic color tokens are reorganized into role groups — `surface`, `text`, `border`, `accent`, `control`, `status` and `mark` — and every color token now has a description of where to use it. Old names such as `primary.*`, `likec4.panel.*`, `highlight.*`, `disabled.*` and `likec4.tag.*.bg` keep working as deprecated aliases.
  
  Typography and surfaces get the same treatment. New text styles by role — `pageTitle`, `sectionTitle`, `body`, `control`, `caption` and `count` — carry their color, so a role looks the same everywhere. New layer styles `surface.canvas`, `surface.panel` and `surface.popover` define the three surface levels (a panel drops its shadow when marked `data-docked`), and the new `button` (default, accent, light) and `listItem` recipes give buttons and list rows one look. Size-based and uppercase text styles (`dimmed.*`, `xs`…`xl`, `fieldLabel`, `eyebrow`) and the `likec4.panel` / `likec4.dropdown` layer styles are deprecated.
  
  Mantine components follow the same tokens: dimmed and bright text, errors, disabled states and everything in the primary color (switches, checkboxes, tabs, filled and light buttons) now use the LikeC4 text, status and accent colors.
  
  Colors were tuned for contrast: secondary text, links, filled buttons on hover and status badges now meet WCAG AA in both themes, input borders are clearly visible, the selected row stands out from the hovered one, and warning is amber so it no longer reads as an error. Dark mode text is a little brighter and menus are a step lighter than panels.
- Updated dependencies [[`04193bb`](https://github.com/likec4/likec4/commit/04193bbf2d8f12e0d2c19089d63042a3ae3183c7), [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958), [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958), [`cc37c37`](https://github.com/likec4/likec4/commit/cc37c376863a22c431b079a7b7d10fde53cd2f22)]:
  - @likec4/style-preset@1.62.1

## 1.62.0

### Patch Changes

- [#3644](https://github.com/likec4/likec4/pull/3644) [`37aaee7`](https://github.com/likec4/likec4/commit/37aaee758216de8f6559a8dcd1240f9e149bffce) Thanks [@davydkov](https://github.com/davydkov)! - LikeC4 styles now use Panda CSS 2. If you run Panda yourself with `@likec4/style-preset`, upgrade to Panda 2 and add `@pandacss/preset-base` to `presets` — v2 no longer injects it for you.
- Updated dependencies [[`238cd87`](https://github.com/likec4/likec4/commit/238cd877182905cc035921ce3fdb8a328093dd91), [`37aaee7`](https://github.com/likec4/likec4/commit/37aaee758216de8f6559a8dcd1240f9e149bffce), [`c05f75f`](https://github.com/likec4/likec4/commit/c05f75f3c9063793a8f593eee23d1e7641305699), [`9a784d3`](https://github.com/likec4/likec4/commit/9a784d3796e6a0fb941071e7b09e6f215ea46b7a)]:
  - @likec4/style-preset@1.62.0

## 1.61.1

### Patch Changes

- Updated dependencies [[`c90bb72`](https://github.com/likec4/likec4/commit/c90bb7220d7024baaae6b5ede93c4674f9031a84)]:
  - @likec4/style-preset@1.61.1

## 1.61.0

### Patch Changes

- [`d1f5178`](https://github.com/likec4/likec4/commit/d1f51781912a64284403e707f734379699acc385) Thanks [@davydkov](https://github.com/davydkov)! - The style preset ships smaller CSS: it defines only the color tokens tags need, per default tag color: `likec4.tag.<color>.bg`, `likec4.tag.<color>.bg.hover`, `likec4.tag.<color>.border` and `likec4.tag.<color>.text`.
  
  `@likec4/core/styles` exports `isDefaultTagColor`.
- Updated dependencies [[`cfa6975`](https://github.com/likec4/likec4/commit/cfa697584f1d7e5e66719569f88e24e092269080), [`7ad6179`](https://github.com/likec4/likec4/commit/7ad6179551028a89e1766bf286992f3cdab76fcc), [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f), [`5d6ba6b`](https://github.com/likec4/likec4/commit/5d6ba6bc428fdbf6a224cdb2b65187ca162d8a45), [`250bd2c`](https://github.com/likec4/likec4/commit/250bd2c4ec45c5ee24c54844cf9a0bb64d653140), [`d1f5178`](https://github.com/likec4/likec4/commit/d1f51781912a64284403e707f734379699acc385)]:
  - @likec4/style-preset@1.61.0

## 1.60.0

### Patch Changes

- Updated dependencies [[`2bf291e`](https://github.com/likec4/likec4/commit/2bf291e6deec01c679e62c881a394eb9a53c51cd)]:
  - @likec4/style-preset@1.60.0

## 1.59.4

### Patch Changes

- Updated dependencies []:
  - @likec4/style-preset@1.59.4

## 1.59.3

### Patch Changes

- [#3154](https://github.com/likec4/likec4/pull/3154) [`6546da5`](https://github.com/likec4/likec4/commit/6546da5b8f5e96ee2d73d6254e5fa8d8c0a63ec4) Thanks [@ckeller42](https://github.com/ckeller42)! - Preserve original colors for non-Bootstrap diagram icons, including bundled brand, cloud provider, and image-based icons. Fixes [#3153](https://github.com/likec4/likec4/issues/3153).
- Updated dependencies [[`6546da5`](https://github.com/likec4/likec4/commit/6546da5b8f5e96ee2d73d6254e5fa8d8c0a63ec4)]:
  - @likec4/style-preset@1.59.3

## 1.59.2

### Patch Changes

- Updated dependencies []:
  - @likec4/style-preset@1.59.2

## 1.59.1

### Patch Changes

- Updated dependencies []:
  - @likec4/style-preset@1.59.1

## 1.59.0

### Patch Changes

- Updated dependencies []:
  - @likec4/style-preset@1.59.0

## 1.57.1

## 1.57.0

## 1.56.0

## 1.55.1

### Patch Changes

- [#2891](https://github.com/likec4/likec4/pull/2891) [`b5e33d1`](https://github.com/likec4/likec4/commit/b5e33d12c548e34f820e565182b0b057505c2f64) Thanks [@ckeller42](https://github.com/ckeller42)! - Improve edge visibility in dark mode by increasing background stroke opacity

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

### Patch Changes

- [#2521](https://github.com/likec4/likec4/pull/2521) [`de2b294`](https://github.com/likec4/likec4/commit/de2b2942322f1a1b0ce4822e40c997ba3fff9e15) Thanks [@davydkov](https://github.com/davydkov)! - - Add two new shapes: `document` and `bucket`
  - Apply border style to element node (previously it was applied to compound nodes and groups), closes [#2502](https://github.com/likec4/likec4/issues/2502)

## 1.46.4

## 1.46.3
