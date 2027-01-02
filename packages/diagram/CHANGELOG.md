# @likec4/diagram

## 1.62.1

### Patch Changes

- [#3693](https://github.com/likec4/likec4/pull/3693) [`4923419`](https://github.com/likec4/likec4/commit/49234196507c8876f52121821534c6a6ed4da343) Thanks [@davydkov](https://github.com/davydkov)! - Diagram panels, overlays, search and popovers now share one set of colors and text styles in light and dark themes. The view browser marks only the current view with an accent, small labels are easier to read, and nothing uses uppercase micro text anymore.

- [#3767](https://github.com/likec4/likec4/pull/3767) [`84fc319`](https://github.com/likec4/likec4/commit/84fc319fee926318d901848c16a943aed0a0eaee) Thanks [@erendirek](https://github.com/erendirek)! - Editor saves every change made in quick succession: a color, shape, border, auto layout or view property changed while the previous change was still being saved was shown in the diagram but never written to the source

- [#3755](https://github.com/likec4/likec4/pull/3755) [`eefb02f`](https://github.com/likec4/likec4/commit/eefb02f0b786d3446ece4c25d6838e797c76bdbd) Thanks [@barust-a](https://github.com/barust-a)! - Views embedded with an `<iframe>` have a full screen button, which opens the diagram with pan and zoom. On another domain the iframe needs `allow="fullscreen"`, as in the snippet of the Share dialog. Closes [#3101](https://github.com/likec4/likec4/issues/3101).

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - Faster pan and zoom of diagrams with long dashed relationships.

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - Faster pan and zoom of diagrams with many relationships.

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - Faster pan of large diagrams when they are zoomed out.

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - Labels, dashes, shadows and buttons of large diagrams stay visible while panning.

- [#3757](https://github.com/likec4/likec4/pull/3757) [`22aa008`](https://github.com/likec4/likec4/commit/22aa008f7de9e89cb934f496dd6e80617576b609) Thanks [@barust-a](https://github.com/barust-a)! - Web addresses in metadata are clickable links in the element details card. Closes [#1640](https://github.com/likec4/likec4/issues/1640).

- [#3712](https://github.com/likec4/likec4/pull/3712) [`bf3f190`](https://github.com/likec4/likec4/commit/bf3f19035f43e3408d4982a4a93ad3d07feea133) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - Fix the React Flow provider error when opening the workspace map in the packaged viewer.

- [#3773](https://github.com/likec4/likec4/pull/3773) [`cb4e797`](https://github.com/likec4/likec4/commit/cb4e797a47bcae5709a32c09fdc6771236976933) Thanks [@hexwander](https://github.com/hexwander)! - Relationship popovers show source and target titles, including for nested and deployed elements. Hover over either title to see its full identifier.

- [#3776](https://github.com/likec4/likec4/pull/3776) [`8c681e0`](https://github.com/likec4/likec4/commit/8c681e0b2cc60933a50c07411ffcc62c96fb782c) Thanks [@leninworld](https://github.com/leninworld)! - Fix edges disappearing on hover in large relationships browsers.

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - Relationships browser no longer freezes on elements with hundreds or thousands of relationships.

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - Relationships browser opens, pans and zooms smoothly with thousands of relationships.

- [#3693](https://github.com/likec4/likec4/pull/3693) [`cc37c37`](https://github.com/likec4/likec4/commit/cc37c376863a22c431b079a7b7d10fde53cd2f22) Thanks [@davydkov](https://github.com/davydkov)! - Dark theme is a step darker and calmer: the canvas is `[#161616](https://github.com/likec4/likec4/issues/161616)`, panels are `#1e1e1e` with a hairline border, and text uses three soft steps instead of near-white, and a soft vignette darkens the edges of the canvas. In light theme the canvas gets a faint gray (`#f7f7f8`) so white panels stand out.
  
  Semantic color tokens are reorganized into role groups — `surface`, `text`, `border`, `accent`, `control`, `status` and `mark` — and every color token now has a description of where to use it. Old names such as `primary.*`, `likec4.panel.*`, `highlight.*`, `disabled.*` and `likec4.tag.*.bg` keep working as deprecated aliases.
  
  Typography and surfaces get the same treatment. New text styles by role — `pageTitle`, `sectionTitle`, `body`, `control`, `caption` and `count` — carry their color, so a role looks the same everywhere. New layer styles `surface.canvas`, `surface.panel` and `surface.popover` define the three surface levels (a panel drops its shadow when marked `data-docked`), and the new `button` (default, accent, light) and `listItem` recipes give buttons and list rows one look. Size-based and uppercase text styles (`dimmed.*`, `xs`…`xl`, `fieldLabel`, `eyebrow`) and the `likec4.panel` / `likec4.dropdown` layer styles are deprecated.
  
  Mantine components follow the same tokens: dimmed and bright text, errors, disabled states and everything in the primary color (switches, checkboxes, tabs, filled and light buttons) now use the LikeC4 text, status and accent colors.
  
  Colors were tuned for contrast: secondary text, links, filled buttons on hover and status badges now meet WCAG AA in both themes, input borders are clearly visible, the selected row stands out from the hovered one, and warning is amber so it no longer reads as an error. Dark mode text is a little brighter and menus are a step lighter than panels.

- [#3813](https://github.com/likec4/likec4/pull/3813) [`0d6bdfa`](https://github.com/likec4/likec4/commit/0d6bdfafd0fe848281b78f1ba3790391a2fb7821) Thanks [@davydkov](https://github.com/davydkov)! - Static sites built with `likec4 build` load about 80 kB less JavaScript (gzip). After a change of the model browsers download only the changed part of the app, libraries stay in the cache.

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - New `enableStickyCompoundHeaders` prop of the diagram, off by default: title and buttons of a compound move along its top to stay in the view, when the compound is wider than the screen.
- Updated dependencies [[`8e15e75`](https://github.com/likec4/likec4/commit/8e15e753ffc58f0dcb769abae9c8b933fbea5f6b), [`d055d90`](https://github.com/likec4/likec4/commit/d055d9090e648a8c6b2df184623cb21703e40bcb), [`a42ac21`](https://github.com/likec4/likec4/commit/a42ac21e05c997da3d3661936f3a42d77b01d2cc), [`e53ff56`](https://github.com/likec4/likec4/commit/e53ff563e5611406a783d9801cda0d0dd0402142), [`e5b578a`](https://github.com/likec4/likec4/commit/e5b578a95b5623aaaf50de292a5544f458cd204b), [`f659ac2`](https://github.com/likec4/likec4/commit/f659ac22841eeb8170dcfdbfab9ef691ae829dd7), [`b664a1e`](https://github.com/likec4/likec4/commit/b664a1e30110c490999414ca9fd25058ef5b0bd1), [`cc37c37`](https://github.com/likec4/likec4/commit/cc37c376863a22c431b079a7b7d10fde53cd2f22)]:
  - @likec4/core@1.62.1
  - @likec4/layouts@1.62.1
  - @likec4/styles@1.62.1

## 1.62.0

### Patch Changes

- [#3637](https://github.com/likec4/likec4/pull/3637) [`479a957`](https://github.com/likec4/likec4/commit/479a957e54f4fbd7cda1b60f5dfd5cfd8610475b) Thanks [@davydkov](https://github.com/davydkov)! - UI customization (experimental) has a new API: the customization file default-exports `createCustomization({ components })`, and the overrides are defined with `customizeComponents`, which takes the same object or the `wrap` function as before. In your own React app, render the provider returned by `createCustomization` above the diagrams.
  
  `defineCustomComponents` and `CustomizationProvider` are removed. The logo slots are renamed: `LogoSvg` to `Logo`, and `LogoIconSvg` to `LogoIcon`.
  
  Migration of a customization file:
  
  ```tsx
  // before
  export default defineCustomComponents(({ wrap }) => ({ ... }))
  // after
  export default createCustomization({
    components: customizeComponents(({ wrap }) => ({ ... })),
  })
  ```
  
  The edge primitives (`EdgeContainer`, `EdgePath`, `EdgeLabel`, `EdgeLabelContainer`, `EdgeMarkers`, `EdgeActionButton`) are exported from `@likec4/diagram/custom` and `likec4/react`.

- [#3674](https://github.com/likec4/likec4/pull/3674) [`7768601`](https://github.com/likec4/likec4/commit/776860107347b42153538d5b30c687647bc3fbb8) Thanks [@amandomv](https://github.com/amandomv)! - The relationship popover in deployment views shows the full target of a relationship to an element inside an instance, such as `Two1.init_parameters.init_counter1`, and lists it under "Resolved from nested". The "browse relationships" button is hidden when the edge has no model relationships to browse.

- [`238cd87`](https://github.com/likec4/likec4/commit/238cd877182905cc035921ce3fdb8a328093dd91) Thanks [@davydkov](https://github.com/davydkov)! - A long relationship technology no longer makes the edge label very wide. It is shown on one line, cut with an ellipsis at the label's maximum width, and the full text appears on hover. In the relationship details popover, a long title or technology wraps instead of overflowing.

- [#3696](https://github.com/likec4/likec4/pull/3696) [`6853c03`](https://github.com/likec4/likec4/commit/6853c038b2dc5a8b6311e469ee51f91c72723a32) Thanks [@davydkov](https://github.com/davydkov)! - Fix the editor lock state and the "Apply semantic layout" busy indicator showing a stale value after the editor starts or restarts

- [#3652](https://github.com/likec4/likec4/pull/3652) [`9c5d75f`](https://github.com/likec4/likec4/commit/9c5d75f87bec9df87dd0ebb6001c3e8caae9c5a4) Thanks [@amandomv](https://github.com/amandomv)! - Long relationship metadata wraps inside its tooltip, instead of running past its edge. Long keys wrap too, so their values keep room.

- [#3636](https://github.com/likec4/likec4/pull/3636) [`ea47358`](https://github.com/likec4/likec4/commit/ea47358a5e4a0519db3266c87560c9d424b4abe0) Thanks [@alexhelkar](https://github.com/alexhelkar)! - In views with `routing ortho`, a corner next to the one you drag, on the same straight stretch, now moves with it, so the stretch stays straight. Hold Alt (Option on macOS) to move one corner alone.

- [#3636](https://github.com/likec4/likec4/pull/3636) [`ea47358`](https://github.com/likec4/likec4/commit/ea47358a5e4a0519db3266c87560c9d424b4abe0) Thanks [@alexhelkar](https://github.com/alexhelkar)! - In views with `routing ortho`, dragging the corner next to an element now moves the point where an edited relationship leaves or enters that element: the end slides along the side while the corner stays beside it. Layouts saved earlier keep their drawing.

- [#3636](https://github.com/likec4/likec4/pull/3636) [`ea47358`](https://github.com/likec4/likec4/commit/ea47358a5e4a0519db3266c87560c9d424b4abe0) Thanks [@alexhelkar](https://github.com/alexhelkar)! - In views with `routing ortho`, edited relationships that leave an element side by side are now ordered by where they turn: the one that turns up or left runs above or left of the one that turns down or right, so they no longer cross each other next to the element.

- [#3644](https://github.com/likec4/likec4/pull/3644) [`37aaee7`](https://github.com/likec4/likec4/commit/37aaee758216de8f6559a8dcd1240f9e149bffce) Thanks [@davydkov](https://github.com/davydkov)! - LikeC4 styles now use Panda CSS 2. If you run Panda yourself with `@likec4/style-preset`, upgrade to Panda 2 and add `@pandacss/preset-base` to `presets` — v2 no longer injects it for you.

- [`c05f75f`](https://github.com/likec4/likec4/commit/c05f75f3c9063793a8f593eee23d1e7641305699) Thanks [@davydkov](https://github.com/davydkov)! - Search and navigation panel polish:
  
  - Search results get a clearer look: a light highlight on hover and an accent on the focused result. Workspace search uses the same style.
  - Search keeps its state when you navigate between views. It is reset when you switch to another project. An error in search no longer breaks the whole diagram.
  - In the navigation panel, clicking a folder in the breadcrumbs toggles the views list, and search also matches the folder path of a view.

- [#3625](https://github.com/likec4/likec4/pull/3625) [`4c72bd9`](https://github.com/likec4/likec4/commit/4c72bd940eefdb36a0a68c5e4778fc68505047ae) Thanks [@amandomv](https://github.com/amandomv)! - Search lists relationships next to elements and views. They match by title, technology, kind, description or either endpoint, and `#tag`, `kind:` and `meta:` filter them too. Picking one opens the view that shows it, or lets you choose when there are several. Tags in the relationship popover now open search, like element tags do.

- [#3692](https://github.com/likec4/likec4/pull/3692) [`8ec6a6c`](https://github.com/likec4/likec4/commit/8ec6a6cf6cbb1bf1445c34f13e829c46d5f71830) Thanks [@davydkov](https://github.com/davydkov)! - Sequence outline animates more smoothly while you walk through a dynamic view: the active step card, step numbers and sub-flow frames move without stretching or jumping

- [#3648](https://github.com/likec4/likec4/pull/3648) [`cd373e9`](https://github.com/likec4/likec4/commit/cd373e9132b186cca52e4345d84139d9b09a20f8) Thanks [@davydkov](https://github.com/davydkov)! - Faster and more predictable app navigation:
  
  - Switching between projects now fits the diagram of the new project, instead of keeping the zoom and position of the previous one when both views have the same id (for example `index`)
  - The app re-renders less: pages subscribe only to the data they show
  - The sidebar with the diagrams tree is removed; use search (`Ctrl+K` / `/`) or the project overview to open views
  - An unknown project in the URL shows "not found" instead of silently opening the first project
  - Browser tab title shows the view and the project
  - `LikeC4Diagram` and `StaticLikeC4Diagram` accept a `projectId` prop, and the `navigateTo` event includes the project id
  - `IconRendererProvider` can be nested: the inner renderer is used first, and falls back to the outer one
  - Fixed types of `likec4:*` virtual modules (`likec4/vite-plugin/modules`), where `LikeC4Model` resolved to `any`

- [#3671](https://github.com/likec4/likec4/pull/3671) [`8da6c54`](https://github.com/likec4/likec4/commit/8da6c5496407a605f803ec7863a52dbfbf31d9ac) Thanks [@amandomv](https://github.com/amandomv)! - The Structure tab in element details shows the element in context: its ancestors, its siblings and its nested elements, each with its shape, kind, technology and number of nested elements. Clicking a row opens that element in the same card, so you can walk up and down the hierarchy. When the parent has more than six children, the siblings are replaced by a row that opens the parent.

- [#3650](https://github.com/likec4/likec4/pull/3650) [`c0a2caf`](https://github.com/likec4/likec4/commit/c0a2cafd333b1c50bd7c82e7c7c186c0332a6b28) Thanks [@amandomv](https://github.com/amandomv)! - Search renders only the results in view, so it stays fast on models with thousands of elements and relationships. The relationships column now lists every match instead of the first 100, and arrow keys, Home and End reach results that are scrolled out of view.

- [#3694](https://github.com/likec4/likec4/pull/3694) [`e65ce76`](https://github.com/likec4/likec4/commit/e65ce76338a01077b24b855978bd6bc697a1efcf) Thanks [@davydkov](https://github.com/davydkov)! - Dynamic view with a manual layout saved before v1.59 shows a clear error, asking to reset the manual layout or sync it with the latest, instead of crashing later in the walkthrough.
  
  `flow` of a layouted dynamic view is now required, and `isDynamicViewWithFlow` is removed: use `isDynamicView`. Removed the deprecated sequence parallel areas: `parallelAreas` in the sequence layout, the `seq-parallel` node and the `seqParallel` custom node renderer.

- [#3656](https://github.com/likec4/likec4/pull/3656) [`e5669ae`](https://github.com/likec4/likec4/commit/e5669aec65afa127699ac231792dcc72b294a0b9) Thanks [@D0ktay](https://github.com/D0ktay)! - The dynamic view walkthrough panel can now be resized by dragging its right edge. It also opens wider on large screens, up to 800px instead of 500px. The width you pick is remembered for the next walkthrough.

- [#3695](https://github.com/likec4/likec4/pull/3695) [`9a784d3`](https://github.com/likec4/likec4/commit/9a784d3796e6a0fb941071e7b09e6f215ea46b7a) Thanks [@davydkov](https://github.com/davydkov)! - The dynamic view walkthrough now always uses the step outline, in both the Diagram and the Sequence variant. The outline shows the steps, the notes of the current step and the nested flows. The old walkthrough controls in the top bar (Stop, Previous, step counter, Next), the separate notes panel and the orange frame for parallel steps are gone. The `likec4.walkthrough.parallelFrame` color token is removed.
- Updated dependencies [[`8e14d01`](https://github.com/likec4/likec4/commit/8e14d01f06d4323b5a0339d4223a77981c3df41c), [`cfe136a`](https://github.com/likec4/likec4/commit/cfe136a86079bd89fec98a832d87f46e00097f43), [`0ae42a3`](https://github.com/likec4/likec4/commit/0ae42a39f3734a4ad575a8547d4d7ce52a4b865d), [`3e9c2fc`](https://github.com/likec4/likec4/commit/3e9c2fc4b8ba0795b526576dc38e586336d1ba86), [`5a71bd3`](https://github.com/likec4/likec4/commit/5a71bd3d1480804e8390dfbba0867167d29ae7a2), [`f7228e8`](https://github.com/likec4/likec4/commit/f7228e8f5114e2f995c4349bc5e38677042fb10a), [`8796956`](https://github.com/likec4/likec4/commit/8796956c1b62104b49312f7c2c3854bd5b28f9c5), [`35b0036`](https://github.com/likec4/likec4/commit/35b00369b19907a6851d311dc6a4ddf27232e026), [`7945a71`](https://github.com/likec4/likec4/commit/7945a713a5e7ee0c2bada3852b07c3f4ca21a9d5), [`ea47358`](https://github.com/likec4/likec4/commit/ea47358a5e4a0519db3266c87560c9d424b4abe0), [`37aaee7`](https://github.com/likec4/likec4/commit/37aaee758216de8f6559a8dcd1240f9e149bffce), [`e65ce76`](https://github.com/likec4/likec4/commit/e65ce76338a01077b24b855978bd6bc697a1efcf), [`b71e4fe`](https://github.com/likec4/likec4/commit/b71e4fed18f00e672cb85b5ec495ce7d99e59662)]:
  - @likec4/core@1.62.0
  - @likec4/styles@1.62.0

## 1.61.1

### Patch Changes

- [#3460](https://github.com/likec4/likec4/pull/3460) [`9cd23df`](https://github.com/likec4/likec4/commit/9cd23df2fb521b4a4ceb4742fbc9f247660bb550) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - A diff can introduce a dynamic view, including a sequence diagram. The view stays out of the model until the diff is applied. While the diff is selected, open it from "In this diff" in the sidebar. Apply moves the view into a `views` block.

- [#3283](https://github.com/likec4/likec4/pull/3283) [`34d4db1`](https://github.com/likec4/likec4/commit/34d4db18047142c4d4dd614804a8529da59b18c5) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Improve manual layout tools: align nodes that have children, distribute selected nodes evenly, and make selected nodes the same width or height.

- [#3581](https://github.com/likec4/likec4/pull/3581) [`a1ac0c4`](https://github.com/likec4/likec4/commit/a1ac0c43e6218196f389853f22ddfcdf24199579) Thanks [@bardrop](https://github.com/bardrop)! - Arrowheads of edges with `ortho` routing now follow the last segment in every browser. Safari drew them all pointing right.

- [#3612](https://github.com/likec4/likec4/pull/3612) [`30d96fc`](https://github.com/likec4/likec4/commit/30d96fcb6c26950bb8213e5cd1ce5abe59cc928c) Thanks [@davydkov](https://github.com/davydkov)! - The projects overview page in a multi-project workspace is redesigned. Projects now open as cards by default, each showing the project's contact person, its folder in the workspace, and which projects it depends on or is used by; element, relationship and view counts appear when you hover a card. The page also has a table view, sorting and workspace totals; the previous diagram is still available as the Map view.
  
  A single-project workspace gets the same look: the project's views as cards with diagram previews or as a table, with the project totals, sorting by name, folder or type, and the same search.
  
  The projects page can now search inside every project: press `⌘K` or `/` to find elements and views across the whole workspace, grouped by project. Type `@name` to limit the search to one project; `kind:` and `#tag` work as in the diagram search.
  
  `Overlay` from `@likec4/diagram/custom` accepts `motionPreset="lift"`: a short fade with an 8px drop instead of the scale-in, for full-screen palettes.
  
  `likec4:projects` now includes each project's `contactPerson` from its config.
  
  In dev mode, clicking a project's folder on its card opens the project config in your editor, and "go to source" in a diagram opens the element, relationship or view at its exact position.
  
  Project cards flag views whose manual layout has drifted; hover the warning to see which views and jump to them.

- [#3604](https://github.com/likec4/likec4/pull/3604) [`d33b8d8`](https://github.com/likec4/likec4/commit/d33b8d80baa02938d172f9cb0c4be88571c938ba) Thanks [@DOKL57](https://github.com/DOKL57)! - Show relationship metadata above the relationship popover on the diagram canvas.

- [#3594](https://github.com/likec4/likec4/pull/3594) [`ef8c876`](https://github.com/likec4/likec4/commit/ef8c8764ba8d48a6dc2750bee0b09e9a8a9e69d6) Thanks [@amandomv](https://github.com/amandomv)! - The relationship counter in the element details follows the Global / Current view toggle: in Global it shows every relationship and no longer says some are hidden. Clicking "N relationships are hidden" switches the diagram to Global.
- Updated dependencies [[`9cd23df`](https://github.com/likec4/likec4/commit/9cd23df2fb521b4a4ceb4742fbc9f247660bb550), [`bfb426f`](https://github.com/likec4/likec4/commit/bfb426fb63cfe876460c97692a4712f4033cf534), [`f3362da`](https://github.com/likec4/likec4/commit/f3362dac2ba35f36a89df05d22a786fd9aa90706), [`30d96fc`](https://github.com/likec4/likec4/commit/30d96fcb6c26950bb8213e5cd1ce5abe59cc928c)]:
  - @likec4/core@1.61.1
  - @likec4/styles@1.61.1

## 1.61.0

### Minor Changes

- [#3468](https://github.com/likec4/likec4/pull/3468) [`f83d159`](https://github.com/likec4/likec4/commit/f83d15987d59e129b06e64b865ed9c5b85088b0e) Thanks [@parisni](https://github.com/parisni)! - Searchable, scrollable project selectors
  
  The project selectors (navigation panel and app header) get a search field: case-insensitive,
  matching project id, title and path, every whitespace-separated term must match, and `*` is a
  wildcard. Arrow keys and Enter navigate the results. The list has a fixed max height and scrolls,
  so workspaces with dozens of projects stay usable. The header selector now opens on click, so it
  does not close while typing.

### Patch Changes

- [`cfa6975`](https://github.com/likec4/likec4/commit/cfa697584f1d7e5e66719569f88e24e092269080) Thanks [@davydkov](https://github.com/davydkov)! - Element details put the description first: technology, links and metadata move to a sidebar that can be resized or hidden (the layout is remembered), and element kind and tags move to the footer of the card. The card remembers its size after you resize it and stays inside the window when dragged; double-click its title or the resize handle to reset its size and position.
  
  The card header shows the element id; hover a part of it to highlight the path to that parent. When an element has a summary that differs from its description, the summary is collapsed above the description and expands on click.
  
  Metadata shows every value at once. Click a key or a value to find other elements with the same metadata. Search supports `meta:key` and `meta:key=value` queries.
  
  The style preset adds a `fieldLabel` text style for small all-caps field labels.

- [#3458](https://github.com/likec4/likec4/pull/3458) [`6361dbc`](https://github.com/likec4/likec4/commit/6361dbc62c8f7c198d4721fce9cdfb4ca66ce0ef) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - Element details, relationship details, and the relationship browser stay available on compare views, including elements a diff adds or removes. The details card shows the diff status.

- [#3489](https://github.com/likec4/likec4/pull/3489) [`9d672fe`](https://github.com/likec4/likec4/commit/9d672fe710ecaa52619f152c2b31d53eee619f82) Thanks [@davydkov](https://github.com/davydkov)! - Copy an element id from the details card: click any part of the `ID` to copy the path up to it (the last part copies the full id). Works with the keyboard too, and for deployment nodes.

- [#3490](https://github.com/likec4/likec4/pull/3490) [`dcf8fef`](https://github.com/likec4/likec4/commit/dcf8fef824432db03c19ea5e30e218d7c2790e38) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - The files listed in `styles.customCss` are now read and their CSS is applied to diagrams. Before, the option was validated but had no effect.

- [#3522](https://github.com/likec4/likec4/pull/3522) [`f4f7055`](https://github.com/likec4/likec4/commit/f4f70552bc8a4aa41e4e01fe557130054eea916f) Thanks [@davydkov](https://github.com/davydkov)! - Experimental UI slot customization: override or wrap registered shell components (`LikeC4Diagram`, `ElementShape`, logos, …) with `CustomizationProvider` and `defineCustomComponents` from `@likec4/diagram/custom` (also available via `likec4/react`).

- [#3362](https://github.com/likec4/likec4/pull/3362) [`53caf3d`](https://github.com/likec4/likec4/commit/53caf3d9298cb993798bf35b5d9bca28630242b4) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Add details popups for deployment nodes and deployed instances, showing descriptions, links, metadata, views, and deployment structure. Instance details respect overrides and provide access to the logical element's details.
  
  Implements [likec4/likec4#2373](https://github.com/likec4/likec4/issues/2373).

- [#3503](https://github.com/likec4/likec4/pull/3503) [`be65d6c`](https://github.com/likec4/likec4/commit/be65d6c93d61f3444a9889e3ea1b38092da151e7) Thanks [@davydkov](https://github.com/davydkov)! - Comparing the manual layout with the latest auto layout is now a dedicated diagram mode. Closing the comparison, navigating to another view or printing always returns to the manual layout. This also fixes the VS Code preview, which kept showing the next view in auto layout after you navigated away while comparing. The comparison is no longer restored after a page reload.
  
  `DiagramApi` gets `startCompare()` and `endCompare()`, and `toggleFeature()` now accepts only `'ReadOnly'`. Replace `toggleFeature('CompareWithLatest')` with these methods.

- [#3522](https://github.com/likec4/likec4/pull/3522) [`7ad6179`](https://github.com/likec4/likec4/commit/7ad6179551028a89e1766bf286992f3cdab76fcc) Thanks [@davydkov](https://github.com/davydkov)! - Links to elements and views in Markdown are shown as pills, and they are clickable wherever element details or navigation are enabled.
  Navigation panel: breadcrumbs animate as you navigate, and folders in them show a chevron. The view details window has a "Compare" button next to the "out of sync" badge. The Diagram/Graph switch is disabled while you edit or compare layouts, and editing is disabled in the graph mode.

- [`cfa6975`](https://github.com/likec4/likec4/commit/cfa697584f1d7e5e66719569f88e24e092269080) Thanks [@davydkov](https://github.com/davydkov)! - Escape closes the search opened on top of element details, instead of closing the details card. Arrow keys move the caret in the search input while an element is selected.

- [#3446](https://github.com/likec4/likec4/pull/3446) [`24b4f44`](https://github.com/likec4/likec4/commit/24b4f44d32f683ecef924ee8f43ad4b472964f98) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Fix Graph view element labels invisible in light mode. Labels were using `--likec4-palette-hiContrast`, which is the high-contrast color relative to an element's fill, so they appeared near-white on a light canvas. They now use the canvas-appropriate default text color.

- [#3461](https://github.com/likec4/likec4/pull/3461) [`6dbcf7b`](https://github.com/likec4/likec4/commit/6dbcf7b3bbe60f1126c8f2bd136151ae5c9eb70c) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Fix ElementDetailsCard throwing when the navigation target view is absent from a partial model. The "Open default view" button now passes the raw view ID to the consumer's onNavigateTo callback instead of resolving it through a strict model lookup that throws for views outside the current model slice.

- [#3455](https://github.com/likec4/likec4/pull/3455) [`5ad0ce6`](https://github.com/likec4/likec4/commit/5ad0ce604740d6c6d018f31bc8900a55606fab22) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Fix relationship metadata tooltip rendering under dialog overlay
  
  The metadata info-icon tooltip in the RelationshipPopover was portaled to
  `document.body`, which placed it behind any `showModal()` overlay (ElementDetails,
  RelationshipDetails). The tooltip now portals into the nearest `<dialog>` ancestor
  when one is present, keeping it in the top layer alongside the overlay.

- [#3389](https://github.com/likec4/likec4/pull/3389) [`3928222`](https://github.com/likec4/likec4/commit/3928222677937716bec5fe3f0999362cbba0dd27) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Add Google Material Symbols support through the `md:` icon prefix.

- [#3492](https://github.com/likec4/likec4/pull/3492) [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f) Thanks [@davydkov](https://github.com/davydkov)! - Links to elements and views in Markdown (`[[cloud.api]]`, `[[view:index]]`) now work in diagrams. They show the element or view title (or your label) with an icon of its type, view links in a different color, and a preview card on hover or keyboard focus (title, kind, summary). In element details, relationship popovers, notes, view details, walkthrough and the sequence outline, a click (or Enter) on an element link shows that element in the details card, and a click on a view link opens the view. Broken links are dimmed and say what is missing. Inside diagram nodes, links are plain text, and they are not clickable when element details or navigation are disabled.

- [#3497](https://github.com/likec4/likec4/pull/3497) [`1ebadfd`](https://github.com/likec4/likec4/commit/1ebadfd4b9f0a90e0bee08e152f76a4b389d166e) Thanks [@davydkov](https://github.com/davydkov)! - Hover cards of element and view links in Markdown show the element icon or the view type icon, and an "Open details" / "Open view" button instead of the hint text.

- [#3494](https://github.com/likec4/likec4/pull/3494) [`5d6ba6b`](https://github.com/likec4/likec4/commit/5d6ba6bc428fdbf6a224cdb2b65187ca162d8a45) Thanks [@davydkov](https://github.com/davydkov)! - Relationship labels are measured with the diagram font (IBM Plex Sans) during layout, so the space reserved for a label matches the rendered label exactly and labels no longer overlap or leave extra gaps. Long labels wrap by width into balanced lines instead of by character count.
  
  In the relationships browser and relationship details, labels are laid out together with elements: they no longer overlap each other, and every relationship goes through its label.
  
  Elements are measured the same way: an element keeps the width of its size and grows in height only when its title, technology and description do not fit. Technology is always shown on a single line.
  
  The style preset exports `EdgeLabelMetrics`, `ElementNodeMetrics` and `DefaultFontFamily` from `@likec4/style-preset/defaults`, the metrics used by both the label styles and the layouts.

- [#3366](https://github.com/likec4/likec4/pull/3366) [`250bd2c`](https://github.com/likec4/likec4/commit/250bd2c4ec45c5ee24c54844cf9a0bb64d653140) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - Model diffs in the UI, see [discussion #1192](https://github.com/likec4/likec4/discussions/1192):
  
  - Compare views: the view before and after the diff in one diagram, with added, removed and modified elements and relationships marked. Switch between as-is, changes and to-be modes in the playground, `likec4 start` and static builds (`likec4 build`). Vite plugin users get them from the `likec4:diffs` virtual module.
  - Playground: review the changes of each file before they are applied, and roll back an applied change.

- [#3555](https://github.com/likec4/likec4/pull/3555) [`ee53cd9`](https://github.com/likec4/likec4/commit/ee53cd9703e2bc438ef567f6bdee47b1260ed7d2) Thanks [@amandomv](https://github.com/amandomv)! - Show relationship tags in the relationship popover, next to technology and description.

- [#3441](https://github.com/likec4/likec4/pull/3441) [`f40850c`](https://github.com/likec4/likec4/commit/f40850c5761396f8d25316eadb5f234328a0006c) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Preserve relationship edge styling from the current view in the relationships browser. Fixes [#1915](https://github.com/likec4/likec4/issues/1915)

- [#3476](https://github.com/likec4/likec4/pull/3476) [`6994a02`](https://github.com/likec4/likec4/commit/6994a024dc4a789967df5d2702d7bd4d2f271e42) Thanks [@AbdelrhmanAiiob](https://github.com/AbdelrhmanAiiob)! - The Search dialog now uses fuzzy search for elements and views, the same as the `search-element` tool of the MCP server. A word can have a typo ("chekout" finds "checkout") and every word has to match the name, title, id or description. The `kind:` and `#tag` searches and the search by element path (`cloud.backend`) work as before.

- [#3477](https://github.com/likec4/likec4/pull/3477) [`e24ce42`](https://github.com/likec4/likec4/commit/e24ce42a1560d74c4f76cee71c0ed06270c760d3) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Show the folder path of a view in the search dialog and the "Select view" picker, for example `Systemlandscape / Target` instead of just `Target`, and match folder names when searching views.

- [#3515](https://github.com/likec4/likec4/pull/3515) [`0a5b6a4`](https://github.com/likec4/likec4/commit/0a5b6a46544b6fe94efe378e2e6bd49688af8553) Thanks [@hosswald](https://github.com/hosswald)! - Fix sequence-step navigation links back to the previous view disappearing after switching views.

- [#3467](https://github.com/likec4/likec4/pull/3467) [`65d60b8`](https://github.com/likec4/likec4/commit/65d60b82affcbd39d194c44cba55bf6a8918332e) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Navigation thumbnails of dynamic views with `variant sequence` now show the sequence layout instead of a flow layout fitted into the wrong bounds.

- [`d1f5178`](https://github.com/likec4/likec4/commit/d1f51781912a64284403e707f734379699acc385) Thanks [@davydkov](https://github.com/davydkov)! - The style preset ships smaller CSS: it defines only the color tokens tags need, per default tag color: `likec4.tag.<color>.bg`, `likec4.tag.<color>.bg.hover`, `likec4.tag.<color>.border` and `likec4.tag.<color>.text`.
  
  `@likec4/core/styles` exports `isDefaultTagColor`.
- Updated dependencies [[`dcf8fef`](https://github.com/likec4/likec4/commit/dcf8fef824432db03c19ea5e30e218d7c2790e38), [`129495d`](https://github.com/likec4/likec4/commit/129495d8a8b24a3189c5fdf84886ab7d4eb37b09), [`aaa53f4`](https://github.com/likec4/likec4/commit/aaa53f42e7e3d20aa0cc85b7c63b4d2b1753738c), [`3928222`](https://github.com/likec4/likec4/commit/3928222677937716bec5fe3f0999362cbba0dd27), [`c5eaa85`](https://github.com/likec4/likec4/commit/c5eaa85423a74f43f3e233e3c2db5aade1b9ed12), [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f), [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f), [`3a4bb8b`](https://github.com/likec4/likec4/commit/3a4bb8bd62ff1ce2af560d6280622cd5908395c6), [`b7ebce3`](https://github.com/likec4/likec4/commit/b7ebce3c1cdd0f9d92ff284a82e09e07b76f935d), [`ca1ba7b`](https://github.com/likec4/likec4/commit/ca1ba7b20116671ac1d2c3a71408d5e504e21989), [`c313fb0`](https://github.com/likec4/likec4/commit/c313fb0ad5428e6cec5f752dcdf0d290a686b0dc), [`9e106b8`](https://github.com/likec4/likec4/commit/9e106b8d205b589d49e9c72d2a80dcdfb74a4aa1), [`d1f5178`](https://github.com/likec4/likec4/commit/d1f51781912a64284403e707f734379699acc385)]:
  - @likec4/core@1.61.0
  - @likec4/styles@1.61.0

## 1.60.0

### Patch Changes

- [#3310](https://github.com/likec4/likec4/pull/3310) [`1fb8e00`](https://github.com/likec4/likec4/commit/1fb8e00a8324bcd4a691025b6228e445150dcc6a) Thanks [@davydkov](https://github.com/davydkov)! - Add new `agent` element shape

- [#3223](https://github.com/likec4/likec4/pull/3223) [`e8f3404`](https://github.com/likec4/likec4/commit/e8f340445f1391b183c7dbf56960258cebbc3346) Thanks [@m-arrieta-r](https://github.com/m-arrieta-r)! - Add a "Graph" display variant for element views, alongside the existing "Diagram" view. It renders elements as compact circles with straight relationship lines, making it easier to see the topology of larger views. Switch between them with the new Diagram/Graph toggle in the navigation panel. In Graph mode, nodes are draggable and animated with a physics-based simulation (repulsion, springs along relationships, and a settle-back bounce), similar to Structurizr's Explore view.

- [#3278](https://github.com/likec4/likec4/pull/3278) [`3e1abd7`](https://github.com/likec4/likec4/commit/3e1abd7365dfc2d2fa749415fbef64580ef71c75) Thanks [@alexhelkar](https://github.com/alexhelkar)! - Switch edge routing between `spline` and `ortho` from the diagram editor's layout panel. The choice is written to the view source as the `routing` property or as the `autoLayout` routing parameter, and stays available for views with a manual layout. Changing the auto-layout direction no longer drops a routing parameter set on the `autoLayout` rule.

- [#3295](https://github.com/likec4/likec4/pull/3295) [`e563800`](https://github.com/likec4/likec4/commit/e5638001c7aeea12b1c9634d5456f837051b3617) Thanks [@cry999](https://github.com/cry999)! - Fix long metadata values in the element details dialog not being truncated with an ellipsis, and show the full value in a tooltip on hover without the tooltip being hidden behind the backdrop or clipped by the dialog. This also keeps long descriptions from being clipped at the edge of the dialog when the element has a long metadata value. Fixes [#3279](https://github.com/likec4/likec4/issues/3279)

- [#3280](https://github.com/likec4/likec4/pull/3280) [`78dc808`](https://github.com/likec4/likec4/commit/78dc808186faf9f0b3324894df0c43d248e484e5) Thanks [@cry999](https://github.com/cry999)! - Fix tooltips in the element details dialog (title, "Open source" and "Open default view" buttons) being rendered behind the dialog backdrop. Fixes [#3256](https://github.com/likec4/likec4/issues/3256)

- [#3344](https://github.com/likec4/likec4/pull/3344) [`63b9094`](https://github.com/likec4/likec4/commit/63b909428e5b5288bfb5d0d5eba64b08f45ed5c4) Thanks [@andrewwbuilds](https://github.com/andrewwbuilds)! - Fix the caret jumping to the end of the search input (Ctrl+K) on arrow keys, Backspace and clicks, which made it impossible to edit the middle of the query or delete a selection. Fixes [#3298](https://github.com/likec4/likec4/issues/3298)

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

- [#3278](https://github.com/likec4/likec4/pull/3278) [`3e1abd7`](https://github.com/likec4/likec4/commit/3e1abd7365dfc2d2fa749415fbef64580ef71c75) Thanks [@alexhelkar](https://github.com/alexhelkar)! - Add orthogonal edge routing to draw relationships with horizontal and vertical segments. Set `routing ortho` in a view, append `ortho` to `autoLayout`, or set `styles.defaults.view.routing` in the project configuration. The default remains `spline`. Changing routing preserves saved node positions and connection control points.
  
  Place automatic labels beside long straight segments, avoiding nodes, other labels, and relationship lines where space permits. Labels update after layout and node moves. Manually positioned labels retain their position or offset during editing.
  
  Separate shared segments of edited orthogonal edges into tracks with a target spacing of 12 diagram units. Track shifts also separate connection points along node borders, subject to the space available at each endpoint.
  
  Keep edited edge labels centered under spline routing, preventing the initial jump by half the label's size.
  
  Keep labels and separated tracks aligned with edited edges when connection handles are offset from node centers.
- Updated dependencies [[`3e1abd7`](https://github.com/likec4/likec4/commit/3e1abd7365dfc2d2fa749415fbef64580ef71c75), [`1c22fb0`](https://github.com/likec4/likec4/commit/1c22fb0bc42d9a0c7a9411efba39546aeeb55437), [`a25fcfa`](https://github.com/likec4/likec4/commit/a25fcfae8e47f3c5c3189b3e534a9c9be4a6aead), [`feb3f4e`](https://github.com/likec4/likec4/commit/feb3f4e4cacb9f456161145f97aeed7143160599), [`1332900`](https://github.com/likec4/likec4/commit/1332900ecc79a10aaa81c5aef2334c6a018974dc), [`2bf291e`](https://github.com/likec4/likec4/commit/2bf291e6deec01c679e62c881a394eb9a53c51cd), [`3e1abd7`](https://github.com/likec4/likec4/commit/3e1abd7365dfc2d2fa749415fbef64580ef71c75)]:
  - @likec4/core@1.60.0
  - @likec4/styles@1.60.0

## 1.59.4

### Patch Changes

- [`f0f3ec6`](https://github.com/likec4/likec4/commit/f0f3ec65212ff0bd0e7d2849d11bebeeeb070c90) Thanks [@davydkov](https://github.com/davydkov)! - Add `minZoom` and `maxZoom` props to control the zoom range of embedded diagrams, and render the view on the first paint instead of starting from an empty canvas.

- [#3252](https://github.com/likec4/likec4/pull/3252) [`cd0d5c9`](https://github.com/likec4/likec4/commit/cd0d5c957db59dfc1b5a10c5c682695f7bf4617d) Thanks [@ckeller42](https://github.com/ckeller42)! - Honor the render-view `fitView` option without hiding navigation controls.

- [#3249](https://github.com/likec4/likec4/pull/3249) [`dd113dd`](https://github.com/likec4/likec4/commit/dd113dd0c7840de1837b568ffae8c1b5e6a5121b) Thanks [@ckeller42](https://github.com/ckeller42)! - Let embedded diagrams start centered at a caller-defined zoom.

- [`e956380`](https://github.com/likec4/likec4/commit/e9563807a92d02a7c361d6072e36d6b5da82f3a7) Thanks [@davydkov](https://github.com/davydkov)! - Redesigned the sequence walkthrough outline. The current step is lifted onto its own card with a larger label, the participants it connects, and its notes rendered inline instead of as a collapsing block. Nested fragments now read as depth: the `loop` / `par` / `alt` / `try` you are standing inside is framed and tinted in the same colour the canvas draws that frame with, levels above it step back in contrast, saturation and surface tone, and levels below it show as an indent and a hairline in their own colour. The recession flattens again as the walkthrough leaves a branch. A breadcrumb above the list names the fragments the current step is nested in, and the header shows the step position with a progress meter.

- [`1e34c19`](https://github.com/likec4/likec4/commit/1e34c19483ec1d21f40c9cc57ce57482fb7f1961) Thanks [@davydkov](https://github.com/davydkov)! - Breadcrumb segments in the sequence outline are now clickable — each one jumps the walkthrough to the first step of that fragment, so you can step back out to the top of an enclosing `alt`, `try` or `loop` in one click.

- [#3218](https://github.com/likec4/likec4/pull/3218) [`4b59d64`](https://github.com/likec4/likec4/commit/4b59d6464a2ff347ffc6380037f5c5899a38b5de) Thanks [@ckeller42](https://github.com/ckeller42)! - Configure the default relationship-browser scope and share links that preserve the selected scope.

- [`a091122`](https://github.com/likec4/likec4/commit/a091122b86bb6f9d1f209a7018a221764c0fa916) Thanks [@davydkov](https://github.com/davydkov)! - The sequence outline now animates between steps. The active step card, its number badge, and the frame around the current fragment each travel to their new position instead of disappearing and reappearing, so walking into or out of a branch reads as one continuous move. Motion is skipped under reduced motion and while panning.
- Updated dependencies [[`4e6ee7a`](https://github.com/likec4/likec4/commit/4e6ee7afc526f3dcacd2b5fb03c9d669c3b78cad), [`add966b`](https://github.com/likec4/likec4/commit/add966b37a0df38e57b84181c3d67f973c099dd2), [`f0f3ec6`](https://github.com/likec4/likec4/commit/f0f3ec65212ff0bd0e7d2849d11bebeeeb070c90)]:
  - @likec4/core@1.59.4
  - @likec4/styles@1.59.4

## 1.59.3

### Patch Changes

- [#3166](https://github.com/likec4/likec4/pull/3166) [`67b696e`](https://github.com/likec4/likec4/commit/67b696e77ef8f97f43e435819a019ff8cc637cec) Thanks [@Phrogz](https://github.com/Phrogz)! - Allow embedded editors to skip waiting for a refreshed view after applying a change locally.

- [#3190](https://github.com/likec4/likec4/pull/3190) [`a77d799`](https://github.com/likec4/likec4/commit/a77d79990089149eb0c4420224ee4368041663fd) Thanks [@Phrogz](https://github.com/Phrogz)! - Expose the built-in manual-layout comparison state and actions to custom viewers.

- [#3164](https://github.com/likec4/likec4/pull/3164) [`ef28a22`](https://github.com/likec4/likec4/commit/ef28a2272630324c38fd2465d2a52696160cb59c) Thanks [@Phrogz](https://github.com/Phrogz)! - Restore node dragging and selection when the editor finishes synchronizing a layout change.

- [#3155](https://github.com/likec4/likec4/pull/3155) [`ecae4b2`](https://github.com/likec4/likec4/commit/ecae4b28259040be97f17041ebcf6ce535fc5fe4) Thanks [@ckeller42](https://github.com/ckeller42)! - Render custom SVG icons reliably in relationship views and allow local SVG icons that use `currentColor` to follow `iconColor`.

- [#3200](https://github.com/likec4/likec4/pull/3200) [`13daa47`](https://github.com/likec4/likec4/commit/13daa47058023ee3b13e660dbeb3df97748b09f0) Thanks [@wataryooou](https://github.com/wataryooou)! - Fix crash when clicking another step during a walkthrough in a `diagram`-variant dynamic view. The click handler asserted the ReactFlow edge type, which is `seq-step` only in the `sequence` variant, and now checks the step id instead. Fixes [#3201](https://github.com/likec4/likec4/issues/3201).

- [#3196](https://github.com/likec4/likec4/pull/3196) [`260ac73`](https://github.com/likec4/likec4/commit/260ac730bdfdeb5a27d4a23497b14ad3e2670de6) Thanks [@ekisu](https://github.com/ekisu)! - Syntax highlight language-tagged Markdown code blocks and combined `diff-<language>` blocks in diagram descriptions and notes.

- [#3176](https://github.com/likec4/likec4/pull/3176) [`2159ad5`](https://github.com/likec4/likec4/commit/2159ad568c6daf555f90d6697fc13bf22150530c) Thanks [@Phrogz](https://github.com/Phrogz)! - Hide the manual layout tools tooltip while its popover is open.

- [#3154](https://github.com/likec4/likec4/pull/3154) [`6546da5`](https://github.com/likec4/likec4/commit/6546da5b8f5e96ee2d73d6254e5fa8d8c0a63ec4) Thanks [@ckeller42](https://github.com/ckeller42)! - Preserve original colors for non-Bootstrap diagram icons, including bundled brand, cloud provider, and image-based icons. Fixes [#3153](https://github.com/likec4/likec4/issues/3153).

- [#3187](https://github.com/likec4/likec4/pull/3187) [`be42269`](https://github.com/likec4/likec4/commit/be422697cab02c760f470d5e74c2b709505f72ac) Thanks [@Phrogz](https://github.com/Phrogz)! - Keep automatically routed relationships automatic when moving connected nodes in the layout editor. Fixes [#3184](https://github.com/likec4/likec4/issues/3184).
- Updated dependencies [[`0888635`](https://github.com/likec4/likec4/commit/0888635f3269978599d0fd724529f876332b362c), [`39dc9cf`](https://github.com/likec4/likec4/commit/39dc9cfc729d2e92d9dd0bb4553ed5abca0a3e5d), [`dc7eba2`](https://github.com/likec4/likec4/commit/dc7eba24559706f2e41ee5f8bfd66e79363de435), [`260ac73`](https://github.com/likec4/likec4/commit/260ac730bdfdeb5a27d4a23497b14ad3e2670de6), [`8a4a690`](https://github.com/likec4/likec4/commit/8a4a6905d5cfd63c1c2e443ea93ad86aba474d5e), [`6546da5`](https://github.com/likec4/likec4/commit/6546da5b8f5e96ee2d73d6254e5fa8d8c0a63ec4)]:
  - @likec4/core@1.59.3
  - @likec4/styles@1.59.3

## 1.59.2

### Patch Changes

- Updated dependencies []:
  - @likec4/core@1.59.2
  - @likec4/styles@1.59.2

## 1.59.1

### Patch Changes

- Updated dependencies []:
  - @likec4/core@1.59.1
  - @likec4/styles@1.59.1

## 1.59.0

### Patch Changes

- [#3084](https://github.com/likec4/likec4/pull/3084) [`76ef007`](https://github.com/likec4/likec4/commit/76ef007fd2fb0c6d52cedcdb3ef048a9f2a624c4) Thanks [@davydkov](https://github.com/davydkov)! - Flow control in dynamic views. Besides `parallel`, steps can now be grouped into flow blocks (each with an optional title):

  - `opt`, `loop` and `break` blocks
  - `alt` with `when` / `else` branches
  - `try` / `catch` / `finally` blocks

  ```likec4
  dynamic view example {
    customer -> app 'opens app'
    alt {
      when 'authorized' {
        app -> api 'requests data'
      }
      else 'not authorized' {
        app -> customer 'shows login'
      }
    }
  }
  ```

  Sequence diagrams render these blocks as nested frames, and actors stay visible when zoomed in (fixes [#3074](https://github.com/likec4/likec4/issues/3074)). During a walkthrough, a docked Sequence Outline panel shows the flow as a collapsible tree that mirrors the block nesting — each step is numbered and every operator carries a colored type tag and step count, so you can jump to any step and keep your place.

  > [!NOTE]
  > Flow control blocks are experimental — syntax and rendering may change. We are looking for your feedback in [discussions](https://github.com/likec4/likec4/discussions)!

  Resolved issues:

  - [#2745](https://github.com/likec4/likec4/issues/2745)
  - [#2993](https://github.com/likec4/likec4/issues/2993)
  - [#3074](https://github.com/likec4/likec4/issues/3074)

- [#2990](https://github.com/likec4/likec4/pull/2990) [`fe33144`](https://github.com/likec4/likec4/commit/fe33144ee9e055371150b70a3db093d22a240626) Thanks [@ckeller42](https://github.com/ckeller42)! - Fixes [#2988](https://github.com/likec4/likec4/issues/2988): diagrams now expose LikeC4 node and relationship text to assistive technologies and allow focused nodes and relationships to be activated from the keyboard.

- [#3056](https://github.com/likec4/likec4/pull/3056) [`31e3671`](https://github.com/likec4/likec4/commit/31e3671c2d94d6f5f057c806868865c660eac23f) Thanks [@ckeller42](https://github.com/ckeller42)! - Add keyboard zoom shortcuts for focused diagrams and make zoomable diagrams keyboard-focusable.

  Fixes [#2915](https://github.com/likec4/likec4/issues/2915)

- [#3060](https://github.com/likec4/likec4/pull/3060) [`c830215`](https://github.com/likec4/likec4/commit/c83021565c2fced17d544177f7acfa52e08451f9) Thanks [@farhan523](https://github.com/farhan523)! - Navigation panel: show the full view description in a tooltip on hover.

  View descriptions in the navigation menu are truncated to fit the item, so long descriptions were not fully readable without opening the view. Hovering a view now reveals its complete description in a tooltip.

  Closes [#2933](https://github.com/likec4/likec4/issues/2933)

- Updated dependencies [[`76ef007`](https://github.com/likec4/likec4/commit/76ef007fd2fb0c6d52cedcdb3ef048a9f2a624c4), [`0994577`](https://github.com/likec4/likec4/commit/09945775fb0c4c64b79eae6f17ee0abce92ef8f1), [`9b9727f`](https://github.com/likec4/likec4/commit/9b9727fcd1201296c4d7e09f7446edd38669328a), [`d0a05fe`](https://github.com/likec4/likec4/commit/d0a05fe8e29105444762542c78c9861a13bfaff0), [`1814846`](https://github.com/likec4/likec4/commit/1814846f629971cec2a392222ab00c42abea47ed), [`061e687`](https://github.com/likec4/likec4/commit/061e6872ee80b1381d3ec047663a22d1ebe6bab5)]:
  - @likec4/core@1.59.0
  - @likec4/styles@1.59.0

## 1.57.1

### Patch Changes

- [`f2c0b57`](https://github.com/likec4/likec4/commit/f2c0b57485e912e85a986d5f89408a6039538ecc) Thanks [@davydkov](https://github.com/davydkov)! - Support deleting elements/edges in the diagram editor (except dynamic views). Selecting nodes (and/or edges) and pressing delete now removes them from the view, automatically dropping any edges connected to a deleted node. The change is added to undo/redo history.

- [`f2c0b57`](https://github.com/likec4/likec4/commit/f2c0b57485e912e85a986d5f89408a6039538ecc) Thanks [@davydkov](https://github.com/davydkov)! - Edit edge label positions in the diagram editor. Select a relationship edge and drag its label to reposition it; the position is saved to the manual layout with undo/redo. A manually placed label moves together with the edge when its curve is reshaped, keeping its offset.

- [#2995](https://github.com/likec4/likec4/pull/2995) [`e14bc24`](https://github.com/likec4/likec4/commit/e14bc24f4337de29c35fac6f7532fc99dd2904ad) Thanks [@davydkov](https://github.com/davydkov)! - fix: "apply latest" action tries to run the new AI layout enhancement

- [#2978](https://github.com/likec4/likec4/pull/2978) [`75e1510`](https://github.com/likec4/likec4/commit/75e1510def804bf9931bf222b03d1034e1181d04) Thanks [@farhan523](https://github.com/farhan523)! - Tags with custom hex / rgb colors now get an accurate text color derived from the background via APCA contrast, instead of the previous CSS-filter workaround. `TagStylesProvider` emits `--colors-likec4-tag-text` for all tags (custom-colored and named), and the `autoTextColor` variant is removed from the `likec4tag` recipe. `getContrastedColorsAPCA` is now exported from `@likec4/core/styles`. Resolves [#2143](https://github.com/likec4/likec4/issues/2143).

- Updated dependencies [[`f2c0b57`](https://github.com/likec4/likec4/commit/f2c0b57485e912e85a986d5f89408a6039538ecc), [`8ad28c7`](https://github.com/likec4/likec4/commit/8ad28c777c76f294483c352180c7e3ea037eddfd), [`75e1510`](https://github.com/likec4/likec4/commit/75e1510def804bf9931bf222b03d1034e1181d04)]:
  - @likec4/core@1.57.1
  - @likec4/styles@1.57.1

## 1.57.0

### Patch Changes

- [#2967](https://github.com/likec4/likec4/pull/2967) [`c46e33e`](https://github.com/likec4/likec4/commit/c46e33e493cd2dd2079246a276e22bd2d6d775e9) Thanks [@ckeller42](https://github.com/ckeller42)! - Fix expanded embedded LikeC4 views rendering with a transparent overlay background.

  Fixes [#2965](https://github.com/likec4/likec4/issues/2965).

- [#2976](https://github.com/likec4/likec4/pull/2976) [`783155b`](https://github.com/likec4/likec4/commit/783155bba49ec60485af2c7f420fbb28e893955c) Thanks [@davydkov](https://github.com/davydkov)! - Fix overlay animations (relationships browser, element details, search) glitching on open/close.

- Updated dependencies [[`311b93d`](https://github.com/likec4/likec4/commit/311b93de360556b9583b901c5ad3d6692b9c9f03), [`35ba3f6`](https://github.com/likec4/likec4/commit/35ba3f637e45fc1072646f646b3442b3235cc29d)]:
  - @likec4/core@1.57.0
  - @likec4/styles@1.57.0

## 1.56.0

### Patch Changes

- [#2921](https://github.com/likec4/likec4/pull/2921) [`5f46082`](https://github.com/likec4/likec4/commit/5f460821526d851ef3bbf8be5a2bd749c2df6a8a) Thanks [@davydkov](https://github.com/davydkov)! - Update Mantine to 9.1.0. The `light` variant of Buttons, Alerts, and ActionIcons now uses solid colors instead of transparency.

- Updated dependencies [[`ace5b2e`](https://github.com/likec4/likec4/commit/ace5b2e5cd261f47bd2e93b6f495e2122ceef16d), [`5f46082`](https://github.com/likec4/likec4/commit/5f460821526d851ef3bbf8be5a2bd749c2df6a8a)]:
  - @likec4/core@1.56.0
  - @likec4/styles@1.56.0

## 1.55.1

### Patch Changes

- [#2894](https://github.com/likec4/likec4/pull/2894) [`0b8825b`](https://github.com/likec4/likec4/commit/0b8825b8c4053a7908d0ba96145687824e2bc597) Thanks [@ckeller42](https://github.com/ckeller42)! - Fix text overflow in relationship popover and element details card when displaying long element names, relationship titles, and technology strings

- [#2875](https://github.com/likec4/likec4/pull/2875) [`36d5627`](https://github.com/likec4/likec4/commit/36d5627ccadda9d80488eaf7695cdde25b61d7df) Thanks [@ckeller42](https://github.com/ckeller42)! - Fix search overlay persisting after navigating to a view via Ctrl+K search

- Updated dependencies [[`b5e33d1`](https://github.com/likec4/likec4/commit/b5e33d12c548e34f820e565182b0b057505c2f64)]:
  - @likec4/styles@1.55.1
  - @likec4/core@1.55.1

## 1.55.0

### Patch Changes

- Updated dependencies [[`6b87578`](https://github.com/likec4/likec4/commit/6b87578486c821fdc1060d69867a10f3c7e6ca9b), [`f684e2f`](https://github.com/likec4/likec4/commit/f684e2fb59745fe62ac2b43c68f1e453ab884cc8), [`347b48f`](https://github.com/likec4/likec4/commit/347b48f7bb67e0a480e231d57c4feeca09b32383), [`9834ebb`](https://github.com/likec4/likec4/commit/9834ebbfa32bdcb40710aac9038839e9da70031e), [`c0048b6`](https://github.com/likec4/likec4/commit/c0048b6ca156508c893e072dfbf9d75bbe4dd8ad)]:
  - @likec4/core@1.55.0
  - @likec4/styles@1.55.0

## 1.54.0

### Patch Changes

- [#2827](https://github.com/likec4/likec4/pull/2827) [`1ae3eb6`](https://github.com/likec4/likec4/commit/1ae3eb6b19a9736f683a8b50c2c883eeb4204885) Thanks [@kavishkartha05](https://github.com/kavishkartha05)! - Fix dynamic view variant setting not being honored when navigating to a dynamic view
  Fixes [#2802](https://github.com/likec4/likec4/issues/2802)

- [#2791](https://github.com/likec4/likec4/pull/2791) [`6d6cdd2`](https://github.com/likec4/likec4/commit/6d6cdd2857f6e804a40c3963f6a4841dfa13bd6c) Thanks [@davydkov](https://github.com/davydkov)! - Fix manual layout alignment tools (Align Left, Right, Center, Top, Middle, Bottom) not working

  Fixes [#2771](https://github.com/likec4/likec4/issues/2771)

- Updated dependencies []:
  - @likec4/core@1.54.0
  - @likec4/styles@1.54.0

## 1.53.0

### Patch Changes

- [#2785](https://github.com/likec4/likec4/pull/2785) [`eddfe46`](https://github.com/likec4/likec4/commit/eddfe462b49d8dd598db443259bc2ba0820b76f1) Thanks [@davydkov](https://github.com/davydkov)! - Fix drag behavior for group nodes

- [#2784](https://github.com/likec4/likec4/pull/2784) [`16386c5`](https://github.com/likec4/likec4/commit/16386c52e0285e6b8a5c859dc45726a7cb1869d4) Thanks [@davydkov](https://github.com/davydkov)! - Fix scroll in walkthrough notes panel. Fixes [#2729](https://github.com/likec4/likec4/issues/2729)

- Updated dependencies [[`39df42e`](https://github.com/likec4/likec4/commit/39df42e69d11a74cfbda94258321860d9437a3f7)]:
  - @likec4/core@1.53.0
  - @likec4/styles@1.53.0

## 1.52.0

### Patch Changes

- [#2665](https://github.com/likec4/likec4/pull/2665) [`6257147`](https://github.com/likec4/likec4/commit/6257147265d69972b4b4f2dc472d0b58a03bc607) Thanks [@ckeller42](https://github.com/ckeller42)! - Add search bar, navigation drawer, and theme toggle to overview page

  - Search for elements and views directly from the overview page via visible search bar or ⌘K
  - Browse all diagrams through sidebar navigation drawer with file/folder/list grouping
  - Toggle dark/light mode from the overview header
  - Navigate from search results to a diagram view with element focus

  Fixes [#1679](https://github.com/likec4/likec4/issues/1679)

- Updated dependencies [[`bc47423`](https://github.com/likec4/likec4/commit/bc474235cf31a7d42e8c4f25328a698bb7edefe3)]:
  - @likec4/core@1.52.0
  - @likec4/styles@1.52.0

## 1.51.0

### Patch Changes

- Updated dependencies [[`41ff551`](https://github.com/likec4/likec4/commit/41ff551974838696fdf4adfcd92edc30afd245c5)]:
  - @likec4/styles@1.51.0
  - @likec4/core@1.51.0

## 1.50.0

### Patch Changes

- [#2656](https://github.com/likec4/likec4/pull/2656) [`7f43ca1`](https://github.com/likec4/likec4/commit/7f43ca19d90f4db0b02c44a72c7eae66dfc76942) Thanks [@copilot-swe-agent](https://github.com/apps/copilot-swe-agent)! - Fix O-version edge markers (odiamond, oarrow, odot) to display as hollow with background fill instead of solid fill

  Fixes [#2634](https://github.com/likec4/likec4/issues/2634)

- Updated dependencies [[`fe468d8`](https://github.com/likec4/likec4/commit/fe468d830544e6f0051ea2203ab137d46932d11e)]:
  - @likec4/core@1.50.0
  - @likec4/styles@1.50.0

## 1.49.0

### Minor Changes

- [#2620](https://github.com/likec4/likec4/pull/2620) [`9e7807b`](https://github.com/likec4/likec4/commit/9e7807b5157a355d23b9f3a2ddff7a10bb1d01a1) Thanks [@davydkov](https://github.com/davydkov)! - Do not build diagram bundle, as components are now exported directly from the package.

### Patch Changes

- [#2616](https://github.com/likec4/likec4/pull/2616) [`4a7c01c`](https://github.com/likec4/likec4/commit/4a7c01c9ee1e2d006f9002b0fed79cb5fdda9a6f) Thanks [@davydkov](https://github.com/davydkov)! - Add new `component` element shape

- [`ceeb0c7`](https://github.com/likec4/likec4/commit/ceeb0c711f99bbd3de63a0ed5c43574c7bde7120) Thanks [@davydkov](https://github.com/davydkov)! - Clean up drifts display

- [`f42c046`](https://github.com/likec4/likec4/commit/f42c046cd4bf1a3f4037cb2020268e729f018300) Thanks [@davydkov](https://github.com/davydkov)! - First iteration of element notes feature to diagrams

  - Add notes property to NodeModel for element annotations
  - Add enableNotes prop to diagram components for controlling notes display
  - Implement visual notes indicator with paper-like styling
  - Support notes in all node types (elements, deployment, sequence actors)
  - Add hover effects and animations for notes indicators

- [`e10ea04`](https://github.com/likec4/likec4/commit/e10ea04bd2119b83cbd4c625640e63cd6e3f2e96) Thanks [@davydkov](https://github.com/davydkov)! - Fix compound nodes not respecting border style from defaults
  Closes [#2501](https://github.com/like-c4/like-c4/issues/2501)

- [#2591](https://github.com/likec4/likec4/pull/2591) [`c05757e`](https://github.com/likec4/likec4/commit/c05757e94fbb791750c897b152b9b631f7ce906c) Thanks [@kaigritun](https://github.com/kaigritun)! - Fix iconColor for custom SVG icons from data URLs by inlining SVG content to enable CSS color inheritance via currentColor

- [`e10ea04`](https://github.com/likec4/likec4/commit/e10ea04bd2119b83cbd4c625640e63cd6e3f2e96) Thanks [@davydkov](https://github.com/davydkov)! - Set fixed icon sizes for consistent rendering

- [`fa87d71`](https://github.com/likec4/likec4/commit/fa87d7138b5c17e5fec037eb408fb9abf4cb6799) Thanks [@davydkov](https://github.com/davydkov)! - Improve compare panel:

  - Add reset manual layout button with tooltip guidance
  - Improve processing state handling with better animation timing
  - Add tooltips for better user guidance on layout restrictions

- [`f42c046`](https://github.com/likec4/likec4/commit/f42c046cd4bf1a3f4037cb2020268e729f018300) Thanks [@davydkov](https://github.com/davydkov)! - Add review drifts feature to the compare panel, highlight drifts in the diagram and add drifts summary panel.

- Updated dependencies [[`f42c046`](https://github.com/likec4/likec4/commit/f42c046cd4bf1a3f4037cb2020268e729f018300), [`507bab3`](https://github.com/likec4/likec4/commit/507bab30cf9e30450cedfc4b27f67718a387b2e7), [`e10ea04`](https://github.com/likec4/likec4/commit/e10ea04bd2119b83cbd4c625640e63cd6e3f2e96), [`e10ea04`](https://github.com/likec4/likec4/commit/e10ea04bd2119b83cbd4c625640e63cd6e3f2e96), [`731a6cb`](https://github.com/likec4/likec4/commit/731a6cb278ef6bc06280bf1ba3b2d8f79c7d7fe6)]:
  - @likec4/core@1.49.0
  - @likec4/styles@1.49.0

## 1.48.0

### Minor Changes

- [`68c6bf2`](https://github.com/likec4/likec4/commit/68c6bf286536e39ec316db906a425e2bfc852a83) Thanks [@davydkov](https://github.com/davydkov)! - Add icon customization options

  - Add iconColor, iconSize, and iconPosition properties to element styles
  - Support icon positioning (left, right, top, bottom) in diagrams and layouts
  - Enable custom icon colors and sizes in element specifications

- [`cd71c00`](https://github.com/likec4/likec4/commit/cd71c00a36cfe3a065a578befe87f6b1d2d26a6d) Thanks [@ckeller42](https://github.com/ckeller42)! - Direct links to Relationship Views, thanks to @ckeller42 in [#2547](https://github.com/ckeller/likec4/pull/2547)

### Patch Changes

- [`c333592`](https://github.com/likec4/likec4/commit/c333592b6342dc4a726864e970c8056bc65fafa8) Thanks [@davydkov](https://github.com/davydkov)! - Fix compound node colors (based on element color and depth)

- [`9aa59c8`](https://github.com/likec4/likec4/commit/9aa59c81f40ac948b32842a265bfdfe48d21bddf) Thanks [@davydkov](https://github.com/davydkov)! - Improved color contrast and visual appearance for compound nodes (nested elements)

- [`6ab5089`](https://github.com/likec4/likec4/commit/6ab5089fc2c1ce472fa5f5a471061056676e5546) Thanks [@davydkov](https://github.com/davydkov)! - Improved font loading performance by migrating to variable fonts and enhanced diagram bounds calculation with better edge handling

- [`e9d70f0`](https://github.com/likec4/likec4/commit/e9d70f0e70c0df8ffa92accea156ecc4c8c20f35) Thanks [@davydkov](https://github.com/davydkov)! - Fix regression with centering dynamic views on switching between `diagram`/`sequence`

- Updated dependencies [[`c333592`](https://github.com/likec4/likec4/commit/c333592b6342dc4a726864e970c8056bc65fafa8), [`68c6bf2`](https://github.com/likec4/likec4/commit/68c6bf286536e39ec316db906a425e2bfc852a83), [`9aa59c8`](https://github.com/likec4/likec4/commit/9aa59c81f40ac948b32842a265bfdfe48d21bddf), [`3049b78`](https://github.com/likec4/likec4/commit/3049b78701df485fff6fae2f0ac9ee08873872c2), [`c186a08`](https://github.com/likec4/likec4/commit/c186a082c6fbb26d2b5169a9c28ca51e540622f6), [`6677d12`](https://github.com/likec4/likec4/commit/6677d124aaf6c45fb1456ce66a5c538634fe5fa0), [`c12f7a1`](https://github.com/likec4/likec4/commit/c12f7a108c19418403f5afc0c06c1e25565f6bf2), [`6ab5089`](https://github.com/likec4/likec4/commit/6ab5089fc2c1ce472fa5f5a471061056676e5546)]:
  - @likec4/core@1.48.0
  - @likec4/styles@1.48.0

## 1.47.0

### Patch Changes

- [#2520](https://github.com/likec4/likec4/pull/2520) [`0112f3d`](https://github.com/likec4/likec4/commit/0112f3deb18d065ce1d97872095b8496cf2dfc97) Thanks [@davydkov](https://github.com/davydkov)! - - Change in LikeC4View React: callback `onBurgerMenuClick` renamed to `onLogoClick`

- [#2521](https://github.com/likec4/likec4/pull/2521) [`de2b294`](https://github.com/likec4/likec4/commit/de2b2942322f1a1b0ce4822e40c997ba3fff9e15) Thanks [@davydkov](https://github.com/davydkov)! - - Add two new shapes: `document` and `bucket`
  - Apply border style to element node (previously it was applied to compound nodes and groups), closes [#2502](https://github.com/likec4/likec4/issues/2502)
- Updated dependencies [[`dbaae67`](https://github.com/likec4/likec4/commit/dbaae67a2f00b6cacf1a0391cd8132b1d5f0e2ee), [`de2b294`](https://github.com/likec4/likec4/commit/de2b2942322f1a1b0ce4822e40c997ba3fff9e15), [`5e38c9b`](https://github.com/likec4/likec4/commit/5e38c9b2fced5fc43aee0326204a443d889a9d37)]:
  - @likec4/core@1.47.0
  - @likec4/styles@1.47.0

## 1.46.4

### Patch Changes

- Updated dependencies []:
  - @likec4/core@1.46.4
  - @likec4/styles@1.46.4

## 1.46.3

### Patch Changes

- Updated dependencies []:
  - @likec4/styles@1.46.3
  - @likec4/core@1.46.3

## 1.46.2

### Patch Changes

- Fixed transparent background of the properties window ([#2473](https://github.com/likec4/likec4/issues/2473))
- Updated dependencies [[`9c5779d`](https://github.com/likec4/likec4/commit/9c5779d872d8de353adf706d1a0edbbcd8bb9671)]:
  - @likec4/core@1.46.2
