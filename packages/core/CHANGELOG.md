# @likec4/core

## 1.62.1

### Patch Changes

- [#3805](https://github.com/likec4/likec4/pull/3805) [`8e15e75`](https://github.com/likec4/likec4/commit/8e15e753ffc58f0dcb769abae9c8b933fbea5f6b) Thanks [@baimocn](https://github.com/baimocn)! - Merged and rounded bounding boxes now fully contain fractional boxes instead of clipping their left and top edges when rounding to integer coordinates.

- [#3769](https://github.com/likec4/likec4/pull/3769) [`d055d90`](https://github.com/likec4/likec4/commit/d055d9090e648a8c6b2df184623cb21703e40bcb) Thanks [@DenisMayorko](https://github.com/DenisMayorko)! - Preserve cached edge direction when restoring a layouted view from cache, so bidirectional deployment edges with `dir: 'both'` do not produce false `direction-changed` drifts after a cache hit.

- [#3760](https://github.com/likec4/likec4/pull/3760) [`a42ac21`](https://github.com/likec4/likec4/commit/a42ac21e05c997da3d3661936f3a42d77b01d2cc) Thanks [@barust-a](https://github.com/barust-a)! - In deployment views, a relation included by its exact ends (`include n2.service -> n1.db`) is now shown even if the same relation is also shown inside another node. Fixes [#1475](https://github.com/likec4/likec4/issues/1475).

- [#3748](https://github.com/likec4/likec4/pull/3748) [`e5b578a`](https://github.com/likec4/likec4/commit/e5b578a95b5623aaaf50de292a5544f458cd204b) Thanks [@DenisMayorko](https://github.com/DenisMayorko)! - Keep relations from both directions when deployment view edges are merged into a bidirectional edge.

- [`f659ac2`](https://github.com/likec4/likec4/commit/f659ac22841eeb8170dcfdbfab9ef691ae829dd7) Thanks [@davydkov](https://github.com/davydkov)! - Memory use no longer grows without limit during long editing sessions, and is lower in workspaces with many projects.

- [#3563](https://github.com/likec4/likec4/pull/3563) [`b664a1e`](https://github.com/likec4/likec4/commit/b664a1e30110c490999414ca9fd25058ef5b0bd1) Thanks [@amandomv](https://github.com/amandomv)! - Style relationships by tag or kind in element views, see [#1234](https://github.com/likec4/likec4/issues/1234): `style relationship.tag = #critical { color red }` or `style relationship.kind = async { line dotted }`, inside a view or in the `views` block to cover every element view in it. Several targets can share one rule, separated by commas, and `!=` matches the relationships without the tag or kind.

## 1.62.0

### Patch Changes

- [#3630](https://github.com/likec4/likec4/pull/3630) [`8e14d01`](https://github.com/likec4/likec4/commit/8e14d01f06d4323b5a0339d4223a77981c3df41c) Thanks [@hanoii](https://github.com/hanoii)! - Add an optional third number to `autoLayout` that sets the space between top-level compounds, `autoLayout TopBottom 120 110 150`. A compound is an element shown with its children, a deployment node with its children, or a group. The space applies next to other compounds and elements on the same level, in element, dynamic and deployment views; compounds nested in another compound keep their spacing. Views without it keep their layout. Changing the layout direction or spacing in the diagram keeps a compound distance written in the source.

- [#3678](https://github.com/likec4/likec4/pull/3678) [`cfe136a`](https://github.com/likec4/likec4/commit/cfe136a86079bd89fec98a832d87f46e00097f43) Thanks [@bardrop](https://github.com/bardrop)! - Compare view "As-is": a modified node no longer keeps an icon it gets only after the diff, and a modified edge no longer keeps a technology or description it gets only after the diff

- [#3633](https://github.com/likec4/likec4/pull/3633) [`0ae42a3`](https://github.com/likec4/likec4/commit/0ae42a39f3734a4ad575a8547d4d7ce52a4b865d) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Compare view "Changes": steps of a dynamic view are matched by their source, so a step inserted by a diff is marked as added and the steps after it are no longer marked as modified or added

- [#3547](https://github.com/likec4/likec4/pull/3547) [`3e9c2fc`](https://github.com/likec4/likec4/commit/3e9c2fc4b8ba0795b526576dc38e586336d1ba86) Thanks [@chiliec](https://github.com/chiliec)! - Deployment views now apply `with { ... }` on element predicates (title, color, description and the rest), the same way element views do. An element predicate with `with` also includes the matched node on its own, instead of silently dropping it when no other predicate had included it.

- [#3626](https://github.com/likec4/likec4/pull/3626) [`5a71bd3`](https://github.com/likec4/likec4/commit/5a71bd3d1480804e8390dfbba0867167d29ae7a2) Thanks [@amandomv](https://github.com/amandomv)! - Deployment views support `rank` blocks, like element views. `rank same` can align nodes in different zones, for example a database and its replica: `rank same { prod.eu.db, prod.us.dbReplica }`. An instance listed in a `rank` block is no longer aligned with the other instances of its element. Writing a model back to DSL also prints `rank` rules of element views now, instead of failing.

- [#3673](https://github.com/likec4/likec4/pull/3673) [`f7228e8`](https://github.com/likec4/likec4/commit/f7228e8f5114e2f995c4349bc5e38677042fb10a) Thanks [@amandomv](https://github.com/amandomv)! - Element kinds in `specification` can define `metadata`. Every element of the kind gets it, and the element's own metadata wins key by key, also in models made with the `Builder`. Generating DSL from the model writes the metadata on the kind.

- [`8796956`](https://github.com/likec4/likec4/commit/8796956c1b62104b49312f7c2c3854bd5b28f9c5) Thanks [@davydkov](https://github.com/davydkov)! - Faster model building and view computation for large models. Ordering elements so that parents come before children now takes linear time instead of quadratic, so building a model with thousands of elements is several times faster.

- [#3669](https://github.com/likec4/likec4/pull/3669) [`35b0036`](https://github.com/likec4/likec4/commit/35b00369b19907a6851d311dc6a4ddf27232e026) Thanks [@zichen0116](https://github.com/zichen0116)! - Fix deployment views so relationship `with` properties apply when `where` matches a deployed instance's logical element kind.

- [#3627](https://github.com/likec4/likec4/pull/3627) [`7945a71`](https://github.com/likec4/likec4/commit/7945a713a5e7ee0c2bada3852b07c3f4ca21a9d5) Thanks [@bardrop](https://github.com/bardrop)! - Plain text of Markdown descriptions and summaries now understands GFM, like the rendered HTML does. Tables become one line per row instead of raw `| a | b |` source, and `~~strikethrough~~` and task list markers are removed. This text is used to size elements in the layout and in search.

- [#3636](https://github.com/likec4/likec4/pull/3636) [`ea47358`](https://github.com/likec4/likec4/commit/ea47358a5e4a0519db3266c87560c9d424b4abe0) Thanks [@alexhelkar](https://github.com/alexhelkar)! - In views with `routing ortho`, dragging the corner next to an element now moves the point where an edited relationship leaves or enters that element: the end slides along the side while the corner stays beside it. Layouts saved earlier keep their drawing.

- [#3694](https://github.com/likec4/likec4/pull/3694) [`e65ce76`](https://github.com/likec4/likec4/commit/e65ce76338a01077b24b855978bd6bc697a1efcf) Thanks [@davydkov](https://github.com/davydkov)! - Dynamic view with a manual layout saved before v1.59 shows a clear error, asking to reset the manual layout or sync it with the latest, instead of crashing later in the walkthrough.
  
  `flow` of a layouted dynamic view is now required, and `isDynamicViewWithFlow` is removed: use `isDynamicView`. Removed the deprecated sequence parallel areas: `parallelAreas` in the sequence layout, the `seq-parallel` node and the `seqParallel` custom node renderer.

- [#3600](https://github.com/likec4/likec4/pull/3600) [`b71e4fe`](https://github.com/likec4/likec4/commit/b71e4fed18f00e672cb85b5ec495ce7d99e59662) Thanks [@amandomv](https://github.com/amandomv)! - Fix `include * -> X where …` and `include X -> * where …` dropping relationships that start or end at an element nested inside `X`. They now show up connected to `X`, like they do without `where`.

## 1.61.1

### Patch Changes

- [#3460](https://github.com/likec4/likec4/pull/3460) [`9cd23df`](https://github.com/likec4/likec4/commit/9cd23df2fb521b4a4ceb4742fbc9f247660bb550) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - A diff can introduce a dynamic view, including a sequence diagram. The view stays out of the model until the diff is applied. While the diff is selected, open it from "In this diff" in the sidebar. Apply moves the view into a `views` block.

- [#3609](https://github.com/likec4/likec4/pull/3609) [`bfb426f`](https://github.com/likec4/likec4/commit/bfb426fb63cfe876460c97692a4712f4033cf534) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - The Markdown export writes the project and view titles as one-line headings and escapes Markdown characters in them, so a title such as `Release #`, `Q&A <draft>` or one with a line break is shown as written. `escapeInlineMarkdown` is now exported from `@likec4/core/utils`.

- [#3586](https://github.com/likec4/likec4/pull/3586) [`f3362da`](https://github.com/likec4/likec4/commit/f3362dac2ba35f36a89df05d22a786fd9aa90706) Thanks [@bardrop](https://github.com/bardrop)! - `isOrthoSpline` is now a type guard that also rejects input that is not a Graphviz spline of `1 + 3n` points, and `splineToPolyline` throws on such input and returns a non-empty polyline.

- [#3612](https://github.com/likec4/likec4/pull/3612) [`30d96fc`](https://github.com/likec4/likec4/commit/30d96fcb6c26950bb8213e5cd1ce5abe59cc928c) Thanks [@davydkov](https://github.com/davydkov)! - The projects overview page in a multi-project workspace is redesigned. Projects now open as cards by default, each showing the project's contact person, its folder in the workspace, and which projects it depends on or is used by; element, relationship and view counts appear when you hover a card. The page also has a table view, sorting and workspace totals; the previous diagram is still available as the Map view.
  
  A single-project workspace gets the same look: the project's views as cards with diagram previews or as a table, with the project totals, sorting by name, folder or type, and the same search.
  
  The projects page can now search inside every project: press `⌘K` or `/` to find elements and views across the whole workspace, grouped by project. Type `@name` to limit the search to one project; `kind:` and `#tag` work as in the diagram search.
  
  `Overlay` from `@likec4/diagram/custom` accepts `motionPreset="lift"`: a short fade with an 8px drop instead of the scale-in, for full-screen palettes.
  
  `likec4:projects` now includes each project's `contactPerson` from its config.
  
  In dev mode, clicking a project's folder on its card opens the project config in your editor, and "go to source" in a diagram opens the element, relationship or view at its exact position.
  
  Project cards flag views whose manual layout has drifted; hover the warning to see which views and jump to them.

## 1.61.0

### Patch Changes

- [#3490](https://github.com/likec4/likec4/pull/3490) [`dcf8fef`](https://github.com/likec4/likec4/commit/dcf8fef824432db03c19ea5e30e218d7c2790e38) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - The files listed in `styles.customCss` are now read and their CSS is applied to diagrams. Before, the option was validated but had no effect.

- [#3521](https://github.com/likec4/likec4/pull/3521) [`129495d`](https://github.com/likec4/likec4/commit/129495d8a8b24a3189c5fdf84886ab7d4eb37b09) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Deployment views now apply `with { ... }` on relation predicates (title, color, line, technology and the rest), the same way element views do. A relation predicate with `with` also includes the relation on its own, instead of only working when another predicate had already included both ends.

- [#3354](https://github.com/likec4/likec4/pull/3354) [`aaa53f4`](https://github.com/likec4/likec4/commit/aaa53f42e7e3d20aa0cc85b7c63b4d2b1753738c) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Support styled and nested `group` boundaries around deployment nodes and instances in deployment views.

- [#3389](https://github.com/likec4/likec4/pull/3389) [`3928222`](https://github.com/likec4/likec4/commit/3928222677937716bec5fe3f0999362cbba0dd27) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Add Google Material Symbols support through the `md:` icon prefix.

- [#3362](https://github.com/likec4/likec4/pull/3362) [`c5eaa85`](https://github.com/likec4/likec4/commit/c5eaa85423a74f43f3e233e3c2db5aade1b9ed12) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Show inherited logical metadata in deployed instance details when the instance has no metadata override.

- [#3492](https://github.com/likec4/likec4/pull/3492) [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f) Thanks [@davydkov](https://github.com/davydkov)! - Links to elements and views in Markdown (`[[cloud.api]]`, `[[view:index]]`) show the element or view title (or your label) in PlantUML, Draw.io and Markdown exports and in MCP tool results, instead of the raw `[[…]]`. Broken links show their target. The LikeC4 DSL export keeps the links as written.
  
  In the model API, `description`, `summary` and `notes` resolve links to titles in `.text` and `.html` (`.md` stays as written), and `LikeC4Model.resolveMarkdownRef` and `resolveMarkdownRefs` from `@likec4/core/utils` resolve links for your own outputs.

- [#3492](https://github.com/likec4/likec4/pull/3492) [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f) Thanks [@davydkov](https://github.com/davydkov)! - Links to elements and views in Markdown (`[[cloud.api]]`, `[[view:index]]`) now work in diagrams. They show the element or view title (or your label) with an icon of its type, view links in a different color, and a preview card on hover or keyboard focus (title, kind, summary). In element details, relationship popovers, notes, view details, walkthrough and the sequence outline, a click (or Enter) on an element link shows that element in the details card, and a click on a view link opens the view. Broken links are dimmed and say what is missing. Inside diagram nodes, links are plain text, and they are not clickable when element details or navigation are disabled.

- [#3491](https://github.com/likec4/likec4/pull/3491) [`3a4bb8b`](https://github.com/likec4/likec4/commit/3a4bb8bd62ff1ce2af560d6280622cd5908395c6) Thanks [@davydkov](https://github.com/davydkov)! - Link to elements and views from Markdown values: `[[cloud.api]]`, `[[cloud.api|label]]` and `[[view:index]]`. In the editor, typing `[[` suggests elements and views of the project, links are highlighted, broken links and unknown prefixes get a warning, and go to definition (Ctrl+click, F12) jumps to the element or view. Inside tables, write the label separator as `\\|`; a literal `[[` is written as `\\[[`.
  
  Implements [#2804](https://github.com/likec4/likec4/issues/2804).

- [#3473](https://github.com/likec4/likec4/pull/3473) [`b7ebce3`](https://github.com/likec4/likec4/commit/b7ebce3c1cdd0f9d92ff284a82e09e07b76f935d) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Elements whose markdown description has a list (or several paragraphs) no longer get extra width. List items and paragraphs used to be glued together into one long line when sizing the element, so items without spaces, like `first-item`, could not wrap.

- [#3366](https://github.com/likec4/likec4/pull/3366) [`ca1ba7b`](https://github.com/likec4/likec4/commit/ca1ba7b20116671ac1d2c3a71408d5e504e21989) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - Model diffs, see [discussion #1192](https://github.com/likec4/likec4/discussions/1192): new `diff` block, a named change set of the model (`remove` elements and relationships, `add` model elements, `extend` existing elements). The model stays as is: diffs are validated against it, and views can reference elements that a diff adds.

- [#3366](https://github.com/likec4/likec4/pull/3366) [`c313fb0`](https://github.com/likec4/likec4/commit/c313fb0ad5428e6cec5f752dcdf0d290a686b0dc) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - Model diffs: apply, discard and safe delete, see [discussion #1192](https://github.com/likec4/likec4/discussions/1192):
  
  - Apply or discard a diff: the `add` blocks are merged into the element definitions of the model files. Code actions in the editor, `likec4 diff list`, and `likec4 diff apply|discard [--dry-run]`.
  - Overlapping diffs (both change the same element or relationship, or one depends on the other) are reported on both diffs and never resolved automatically: applying an overlapping diff needs a confirmation (`--accept-overlaps`). Other diffs are never edited; the diffs an edit breaks are reported.
  - Safe delete: remove an element and everything that references it in one edit, with a dry run that reports relationships, deployed instances, affected views and orphans. Code action in the editor, `likec4 safe-delete [--dry-run]`, and the MCP tools `removal-impact` and `list-diffs`.

- [#3375](https://github.com/likec4/likec4/pull/3375) [`9e106b8`](https://github.com/likec4/likec4/commit/9e106b8d205b589d49e9c72d2a80dcdfb74a4aa1) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Preserve explicit relationships to parent elements when descendant relationships point in the opposite direction, while still removing redundant same-direction relationships. Fixes [#3302](https://github.com/likec4/likec4/issues/3302)

- [`d1f5178`](https://github.com/likec4/likec4/commit/d1f51781912a64284403e707f734379699acc385) Thanks [@davydkov](https://github.com/davydkov)! - The style preset ships smaller CSS: it defines only the color tokens tags need, per default tag color: `likec4.tag.<color>.bg`, `likec4.tag.<color>.bg.hover`, `likec4.tag.<color>.border` and `likec4.tag.<color>.text`.
  
  `@likec4/core/styles` exports `isDefaultTagColor`.

## 1.60.0

### Patch Changes

- [#3278](https://github.com/likec4/likec4/pull/3278) [`3e1abd7`](https://github.com/likec4/likec4/commit/3e1abd7365dfc2d2fa749415fbef64580ef71c75) Thanks [@alexhelkar](https://github.com/alexhelkar)! - Switch edge routing between `spline` and `ortho` from the diagram editor's layout panel. The choice is written to the view source as the `routing` property or as the `autoLayout` routing parameter, and stays available for views with a manual layout. Changing the auto-layout direction no longer drops a routing parameter set on the `autoLayout` rule.

- [#3305](https://github.com/likec4/likec4/pull/3305) [`1c22fb0`](https://github.com/likec4/likec4/commit/1c22fb0bc42d9a0c7a9411efba39546aeeb55437) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Support `include ... with { navigateTo ... }` in deployment views, allowing deployment nodes and instances to link to subsystem views.

- [#3342](https://github.com/likec4/likec4/pull/3342) [`a25fcfa`](https://github.com/likec4/likec4/commit/a25fcfae8e47f3c5c3189b3e534a9c9be4a6aead) Thanks [@andrewwbuilds](https://github.com/andrewwbuilds)! - Fix `with` overrides not being applied to relationships matched by a `where metadata.*` condition. Fixes [#3301](https://github.com/likec4/likec4/issues/3301)

- [#3300](https://github.com/likec4/likec4/pull/3300) [`feb3f4e`](https://github.com/likec4/likec4/commit/feb3f4e4cacb9f456161145f97aeed7143160599) Thanks [@luantaraschi](https://github.com/luantaraschi)! - Fix `Element @project not found` error for relationships between imported top-level elements from the same project

- [#3356](https://github.com/likec4/likec4/pull/3356) [`1332900`](https://github.com/likec4/likec4/commit/1332900ecc79a10aaa81c5aef2334c6a018974dc) Thanks [@kindasorrow](https://github.com/kindasorrow)! - Fix `rank` constraints having no effect when added, changed or removed in an existing view: the view is now re-laid out instead of reusing the cached layout. Fixes [#3211](https://github.com/likec4/likec4/issues/3211)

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

## 1.59.4

### Patch Changes

- [#3227](https://github.com/likec4/likec4/pull/3227) [`4e6ee7a`](https://github.com/likec4/likec4/commit/4e6ee7afc526f3dcacd2b5fb03c9d669c3b78cad) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Deployment relationships now support the `<->` and `-[kind]<->` bidirectional syntax introduced in v1.59.3.

- [#3266](https://github.com/likec4/likec4/pull/3266) [`add966b`](https://github.com/likec4/likec4/commit/add966b37a0df38e57b84181c3d67f973c099dd2) Thanks [@chiliec](https://github.com/chiliec)! - Apply relationship kind's default `title` from specification to dynamic view steps that have no own title (consistent with `technology`)

- [`f0f3ec6`](https://github.com/likec4/likec4/commit/f0f3ec65212ff0bd0e7d2849d11bebeeeb070c90) Thanks [@davydkov](https://github.com/davydkov)! - Improve how edits made from the UI are written back to the source:

  - Element style rules are inserted inside the view body with correct indentation, and existing style properties are updated in place instead of drifting.
  - View tags are written as a complete set. Clearing the last tag removes the tags line, and `ViewChange.ChangeProperty` now takes `tags` instead of `tag: { add, remove }`.
  - Renaming a view no longer repeats the folder path it already lives in.
  - Elements no longer report tags that are missing from the specification, which could happen for imported elements. `LikeC4Model.tagsFromSpecification` returns all declared tags.

## 1.59.3

### Patch Changes

- [#3150](https://github.com/likec4/likec4/pull/3150) [`0888635`](https://github.com/likec4/likec4/commit/0888635f3269978599d0fd724529f876332b362c) Thanks [@merlincat11](https://github.com/merlincat11)! - Add optional view order metadata for sorting sibling views in navigation.

- [#3215](https://github.com/likec4/likec4/pull/3215) [`39dc9cf`](https://github.com/likec4/likec4/commit/39dc9cfc729d2e92d9dd0bb4553ed5abca0a3e5d) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Allow escaping a forward slash in a title with `\/` so it doesn't create a view folder. This also applies to element titles, so `implicitViews` no longer split an auto-generated view into an unwanted subfolder when the element's title contains a slash.

- [#2949](https://github.com/likec4/likec4/pull/2949) [`dc7eba2`](https://github.com/likec4/likec4/commit/dc7eba24559706f2e41ee5f8bfd66e79363de435) Thanks [@ckeller42](https://github.com/ckeller42)! - Allow model relationships to use the documented `<->` and `-[kind]<->` syntax, preserve bidirectional semantics through styling and relationship extensions, and include/exclude them from either endpoint in view relationship expressions. Fixes [#2927](https://github.com/likec4/likec4/issues/2927).

- [#3196](https://github.com/likec4/likec4/pull/3196) [`260ac73`](https://github.com/likec4/likec4/commit/260ac730bdfdeb5a27d4a23497b14ad3e2670de6) Thanks [@ekisu](https://github.com/ekisu)! - Syntax highlight language-tagged Markdown code blocks and combined `diff-<language>` blocks in diagram descriptions and notes.

- [#3147](https://github.com/likec4/likec4/pull/3147) [`8a4a690`](https://github.com/likec4/likec4/commit/8a4a6905d5cfd63c1c2e443ea93ad86aba474d5e) Thanks [@farhan523](https://github.com/farhan523)! - Allow referencing global predicate groups inside view groups, so a reusable set of predicates can be scoped into a named group:

  ```likec4
  views {
    view of newServices {
      include cloud.new.*

      group 'Microservices' {
        global predicate microservices
      }
    }
  }
  ```

## 1.59.2

## 1.59.1

## 1.59.0

### Minor Changes

- [#3053](https://github.com/likec4/likec4/pull/3053) [`d0a05fe`](https://github.com/likec4/likec4/commit/d0a05fe8e29105444762542c78c9861a13bfaff0) Thanks [@farhan523](https://github.com/farhan523)! - Allow defining `title`, `description` and links on relationship kinds in the `specification`, the same way as for element kinds. These properties are inherited by every relationship of that kind and can be overridden per relationship.

  ```likec4
  specification {
    relationship async {
      title 'Asynchronous'
      description 'Communication over a message broker'
      link https://example.com/async
    }
  }
  ```

  Closes [#2260](https://github.com/likec4/likec4/issues/2260)

- [#3083](https://github.com/likec4/likec4/pull/3083) [`1814846`](https://github.com/likec4/likec4/commit/1814846f629971cec2a392222ab00c42abea47ed) Thanks [@farhan523](https://github.com/farhan523)! - Allow defining tags on relationship kinds in the `specification`, the same way as for element kinds. Tags are inherited by every relationship of that kind (merged with the relationship's own tags), so they can be used in view predicates like `where tag is #tcp`.

  ```likec4
  specification {
    relationship https {
      #tcp
      head diamond
    }
    tag tcp
  }
  ```

  Closes [#2533](https://github.com/likec4/likec4/issues/2533)

- [#2984](https://github.com/likec4/likec4/pull/2984) [`061e687`](https://github.com/likec4/likec4/commit/061e6872ee80b1381d3ec047663a22d1ebe6bab5) Thanks [@davydkov](https://github.com/davydkov)! - Add programmatic enrichment + DSL writeback for loaded workspaces (resolves [#2833](https://github.com/likec4/likec4/issues/2833)).

  - `Builder.fromParsed(data, mode?)` — seed a `Builder` from an existing `ParsedLikeC4ModelData`. The returned builder is `Builder<AnyTypes>` (kinds/FQNs unknown at compile time); pass an explicit generic to opt back into a typed Builder. `mode` (`'strict'` | `'editable'`, default `'editable'`) controls duplicate handling: in `editable` mode re-declaring an existing FQN with the same kind edits it in place; pass `'strict'` to throw on duplicates instead.
  - `LikeC4.parsedModel(project?)` — exposes the parsed model on the public `LikeC4` instance.
  - `LikeC4.toBuilder(mode?, project?)` — returns a Builder seeded from the parsed workspace; chain `.model(...)` / `.deployment(...)` / `.views(...)` to extend it. Defaults to `editable` (re-declaring a loaded element edits it); pass `'strict'` for a builder where duplicate FQNs throw.
  - `LikeC4.toTypedBuilder({ specification, mode?, project? })` — validates the given specification against the loaded model (subset semantics — every declared kind/tag/metadata key must exist) and returns a Builder typed by it (`Builder<Types.FromSpecification<Spec>>`), replacing the unchecked `as unknown as Builder<...>` cast. Backed by the new `assertSpecificationCompatible` helper exported from `@likec4/core/builder`.
  - `LikeC4.toDSL(project?)` — renders the parsed model back to `.c4` DSL source via `@likec4/generators/likec4`.
  - `writeDSL(likec4, targetDir, options?)` — Node-only helper exported from `likec4` (and `@likec4/language-services/node`) that writes the rendered DSL to disk.

  The DSL round-trip is intentionally LOSSY: comments, source positions and original formatting are not preserved.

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

- [#3055](https://github.com/likec4/likec4/pull/3055) [`0994577`](https://github.com/likec4/likec4/commit/09945775fb0c4c64b79eae6f17ee0abce92ef8f1) Thanks [@ckeller42](https://github.com/ckeller42)! - Inherit relationship kind styles in dynamic views.

  Fixes [#2916](https://github.com/likec4/likec4/issues/2916)

- [#3099](https://github.com/likec4/likec4/pull/3099) [`9b9727f`](https://github.com/likec4/likec4/commit/9b9727fcd1201296c4d7e09f7446edd38669328a) Thanks [@kindasorrow](https://github.com/kindasorrow)! - Relationships browser: keep the direct parent of leaf elements when flattening hierarchy. Previously a single-child chain was collapsed to "root + leaf", so a nested component was rendered as a direct child of a distant ancestor and its owner was not visible.

## 1.57.1

### Patch Changes

- [`f2c0b57`](https://github.com/likec4/likec4/commit/f2c0b57485e912e85a986d5f89408a6039538ecc) Thanks [@davydkov](https://github.com/davydkov)! - Edit edge label positions in the diagram editor. Select a relationship edge and drag its label to reposition it; the position is saved to the manual layout with undo/redo. A manually placed label moves together with the edge when its curve is reshaped, keeping its offset.

- [#2986](https://github.com/likec4/likec4/pull/2986) [`8ad28c7`](https://github.com/likec4/likec4/commit/8ad28c777c76f294483c352180c7e3ea037eddfd) Thanks [@ckeller42](https://github.com/ckeller42)! - Fix deployment relationship filters so source and target metadata predicates use deployed instance metadata.
  Instance metadata replaces, not merges with, model element metadata, matching existing deployment model semantics.

- [#2978](https://github.com/likec4/likec4/pull/2978) [`75e1510`](https://github.com/likec4/likec4/commit/75e1510def804bf9931bf222b03d1034e1181d04) Thanks [@farhan523](https://github.com/farhan523)! - Tags with custom hex / rgb colors now get an accurate text color derived from the background via APCA contrast, instead of the previous CSS-filter workaround. `TagStylesProvider` emits `--colors-likec4-tag-text` for all tags (custom-colored and named), and the `autoTextColor` variant is removed from the `likec4tag` recipe. `getContrastedColorsAPCA` is now exported from `@likec4/core/styles`. Resolves [#2143](https://github.com/likec4/likec4/issues/2143).

## 1.57.0

### Minor Changes

- [#2939](https://github.com/likec4/likec4/pull/2939) [`311b93d`](https://github.com/likec4/likec4/commit/311b93de360556b9583b901c5ad3d6692b9c9f03) Thanks [@galuszkak](https://github.com/galuszkak)! - Support expanding merged relationships into separate edges with the `multiple` flag. Set `multiple true` on a relationship kind in `specification`, or per-view via `with { multiple true }`, to show each relationship as its own edge with its own label instead of merging them into a single `[...]` edge. Resolves [#663](https://github.com/likec4/likec4/issues/663).

- [#2935](https://github.com/likec4/likec4/pull/2935) [`35ba3f6`](https://github.com/likec4/likec4/commit/35ba3f637e45fc1072646f646b3442b3235cc29d) Thanks [@Kiiv](https://github.com/Kiiv)! - feat: add `includeAncestors` property to deployment views to include all ancestors of visible nodes. Fix https://github.com/likec4/likec4/issues/1483

## 1.56.0

### Minor Changes

- [#2912](https://github.com/likec4/likec4/pull/2912) [`ace5b2e`](https://github.com/likec4/likec4/commit/ace5b2e5cd261f47bd2e93b6f495e2122ceef16d) Thanks [@Kiiv](https://github.com/Kiiv)! - Improve color palette used for element rendering to be more accurate with the color specified by the user. Fix https://github.com/likec4/likec4/issues/2101

### Patch Changes

- [#2921](https://github.com/likec4/likec4/pull/2921) [`5f46082`](https://github.com/likec4/likec4/commit/5f460821526d851ef3bbf8be5a2bd749c2df6a8a) Thanks [@davydkov](https://github.com/davydkov)! - Update Mantine to 9.1.0. The `light` variant of Buttons, Alerts, and ActionIcons now uses solid colors instead of transparency.

## 1.55.1

## 1.55.0

### Patch Changes

- [#2864](https://github.com/likec4/likec4/pull/2864) [`6b87578`](https://github.com/likec4/likec4/commit/6b87578486c821fdc1060d69867a10f3c7e6ca9b) Thanks [@davydkov](https://github.com/davydkov)! - Inherit relationship styles (color, line, head, tail) from specification in dynamic views

  Fixes [#2797](https://github.com/likec4/likec4/issues/2797)

- [#2860](https://github.com/likec4/likec4/pull/2860) [`f684e2f`](https://github.com/likec4/likec4/commit/f684e2fb59745fe62ac2b43c68f1e453ab884cc8) Thanks [@davydkov](https://github.com/davydkov)! - Fix custom element `description` and `summary` being overwritten by specification defaults in Builder API

  Fixes [#2795](https://github.com/likec4/likec4/issues/2795)

- [#2883](https://github.com/likec4/likec4/pull/2883) [`347b48f`](https://github.com/likec4/likec4/commit/347b48f7bb67e0a480e231d57c4feeca09b32383) Thanks [@ckeller42](https://github.com/ckeller42)! - Fix crash on views with manual layout in dev mode (applyManualLayout invariant)

- [#2881](https://github.com/likec4/likec4/pull/2881) [`9834ebb`](https://github.com/likec4/likec4/commit/9834ebbfa32bdcb40710aac9038839e9da70031e) Thanks [@ckeller42](https://github.com/ckeller42)! - Allow data: URIs in markdown image src (rehype-sanitize protocols)

- [#2858](https://github.com/likec4/likec4/pull/2858) [`c0048b6`](https://github.com/likec4/likec4/commit/c0048b6ca156508c893e072dfbf9d75bbe4dd8ad) Thanks [@davydkov](https://github.com/davydkov)! - Fix predicate evaluation for wildcard expressions with `where`.
  Previously, `include * where` was applying filter to the root elements (or children inside scoped view).
  Now it applies the filter to all elements, to match the wildcard semantics.

  Fixes [#2837](https://github.com/likec4/likec4/issues/2837)

## 1.54.0

## 1.53.0

### Minor Changes

- [#2769](https://github.com/likec4/likec4/pull/2769) [`39df42e`](https://github.com/likec4/likec4/commit/39df42e69d11a74cfbda94258321860d9437a3f7) Thanks [@galuszkak](https://github.com/galuszkak)! - Support `metadata` filtering in view predicates

  - Filter elements and relations by metadata key existence (`where metadata.key`) or value (`where metadata.key = 'value'`)
  - Works with `!=` for negation and supports `source.metadata` / `target.metadata` for relation participants

## 1.52.0

### Patch Changes

- [#2713](https://github.com/likec4/likec4/pull/2713) [`bc47423`](https://github.com/likec4/likec4/commit/bc474235cf31a7d42e8c4f25328a698bb7edefe3) Thanks [@davydkov](https://github.com/davydkov)! - Remove deprecated ManualLayoutV1 and related migration command

## 1.51.0

## 1.50.0

### Patch Changes

- [#2642](https://github.com/likec4/likec4/pull/2642) [`fe468d8`](https://github.com/likec4/likec4/commit/fe468d830544e6f0051ea2203ab137d46932d11e) Thanks [@davydkov](https://github.com/davydkov)! - Automatically derive element technology from icon name when not set explicitly.
  Elements with `aws:`, `azure:`, `gcp:`, or `tech:` icons will get a human-readable technology label
  (e.g. `tech:apache-flink` → "Apache Flink"). Can be disabled via `inferTechnologyFromIcon: false` in project config.

## 1.49.0

### Patch Changes

- [`f42c046`](https://github.com/likec4/likec4/commit/f42c046cd4bf1a3f4037cb2020268e729f018300) Thanks [@davydkov](https://github.com/davydkov)! - First iteration of element notes feature to diagrams

  - Add notes property to NodeModel for element annotations
  - Add enableNotes prop to diagram components for controlling notes display
  - Implement visual notes indicator with paper-like styling
  - Support notes in all node types (elements, deployment, sequence actors)
  - Add hover effects and animations for notes indicators

- [#2624](https://github.com/likec4/likec4/pull/2624) [`507bab3`](https://github.com/likec4/likec4/commit/507bab30cf9e30450cedfc4b27f67718a387b2e7) Thanks [@davydkov](https://github.com/davydkov)! - Enhanced hover tooltips in editor now show relationship counts and clickable links to views containing the element

- [`e10ea04`](https://github.com/likec4/likec4/commit/e10ea04bd2119b83cbd4c625640e63cd6e3f2e96) Thanks [@davydkov](https://github.com/davydkov)! - Fix compound nodes not respecting border style from defaults
  Closes [#2501](https://github.com/like-c4/like-c4/issues/2501)

- [`731a6cb`](https://github.com/likec4/likec4/commit/731a6cb278ef6bc06280bf1ba3b2d8f79c7d7fe6) Thanks [@davydkov](https://github.com/davydkov)! - Add notes to the elements and relationships using `with`. Example:

  ```
  view {
    include
      some.element with {
        notes '''
          This is a note for some.element.
          It can contain multiple lines and **markdown** formatting.
        '''
      }
  }
  ```

  Relates to [#2567](https://github.com/likec4/likec4/issues/2567)

## 1.48.0

### Minor Changes

- [`68c6bf2`](https://github.com/likec4/likec4/commit/68c6bf286536e39ec316db906a425e2bfc852a83) Thanks [@davydkov](https://github.com/davydkov)! - Add icon customization options

  - Add iconColor, iconSize, and iconPosition properties to element styles
  - Support icon positioning (left, right, top, bottom) in diagrams and layouts
  - Enable custom icon colors and sizes in element specifications

- [`c186a08`](https://github.com/likec4/likec4/commit/c186a082c6fbb26d2b5169a9c28ca51e540622f6) Thanks [@davydkov](https://github.com/davydkov)! - Add API to compute Adhoc views (not defined in the model and computed on demand)

### Patch Changes

- [`c333592`](https://github.com/likec4/likec4/commit/c333592b6342dc4a726864e970c8056bc65fafa8) Thanks [@davydkov](https://github.com/davydkov)! - Fix compound node colors (based on element color and depth)

- [`9aa59c8`](https://github.com/likec4/likec4/commit/9aa59c81f40ac948b32842a265bfdfe48d21bddf) Thanks [@davydkov](https://github.com/davydkov)! - Improved color contrast and visual appearance for compound nodes (nested elements)

- [`6677d12`](https://github.com/likec4/likec4/commit/6677d124aaf6c45fb1456ce66a5c538634fe5fa0) Thanks [@davydkov](https://github.com/davydkov)! - Derive technology in RelationshipModel and DeploymentRelationModel from kind specification when not explicitly set

- [#2543](https://github.com/likec4/likec4/pull/2543) [`c12f7a1`](https://github.com/likec4/likec4/commit/c12f7a108c19418403f5afc0c06c1e25565f6bf2) Thanks [@copilot-swe-agent](https://github.com/apps/copilot-swe-agent)! - Dynamic view steps now inherit technology and description from model relationships and specification relationship kinds

- [`6ab5089`](https://github.com/likec4/likec4/commit/6ab5089fc2c1ce472fa5f5a471061056676e5546) Thanks [@davydkov](https://github.com/davydkov)! - Improved font loading performance by migrating to variable fonts and enhanced diagram bounds calculation with better edge handling

## 1.47.0

### Patch Changes

- [#2520](https://github.com/likec4/likec4/pull/2520) [`dbaae67`](https://github.com/likec4/likec4/commit/dbaae67a2f00b6cacf1a0391cd8132b1d5f0e2ee) Thanks [@davydkov](https://github.com/davydkov)! - Add `computeProjectsView`, as an overview of projects and their relationships

- [#2521](https://github.com/likec4/likec4/pull/2521) [`de2b294`](https://github.com/likec4/likec4/commit/de2b2942322f1a1b0ce4822e40c997ba3fff9e15) Thanks [@davydkov](https://github.com/davydkov)! - - Add two new shapes: `document` and `bucket`

  - Apply border style to element node (previously it was applied to compound nodes and groups), closes [#2502](https://github.com/likec4/likec4/issues/2502)

- [#2520](https://github.com/likec4/likec4/pull/2520) [`5e38c9b`](https://github.com/likec4/likec4/commit/5e38c9b2fced5fc43aee0326204a443d889a9d37) Thanks [@davydkov](https://github.com/davydkov)! - Fixed issue with computation of views with groups, that led to missing relations.
  Exclude imported elements from views if have no relationships and not included explicitly

## 1.46.4

## 1.46.3

## 1.46.2

### Patch Changes

- [#2476](https://github.com/likec4/likec4/pull/2476) [`9c5779d`](https://github.com/likec4/likec4/commit/9c5779d872d8de353adf706d1a0edbbcd8bb9671) Thanks [@davydkov](https://github.com/davydkov)! - Deployment nodes name is wrong derived from instanceOf, fixes [#2387](https://github.com/likec4/likec4/issues/2387)
