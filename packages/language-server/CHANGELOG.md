# @likec4/language-server

## 1.62.1

### Patch Changes

- [`3afe2ac`](https://github.com/likec4/likec4/commit/3afe2ace72be4003adc000f48c4053caeb83317b) Thanks [@davydkov](https://github.com/davydkov)! - Added the `--cache-dir` option to `likec4 start`, `build`, `validate`, `export png`, `export jpg` and `mcp`, and to `likec4-mcp`. It keeps computed layouts on disk, so projects with thousands of views do not lay out all of them again.

- [#3724](https://github.com/likec4/likec4/pull/3724) [`3a07034`](https://github.com/likec4/likec4/commit/3a07034c3d6c0d536865b8d28b4d6f67548b9838) Thanks [@barust-a](https://github.com/barust-a)! - In a diff's compare views, elements with a scoped view now show the button to navigate to it, as in the views of the model. Fixes [#3721](https://github.com/likec4/likec4/issues/3721).

- [#3766](https://github.com/likec4/likec4/pull/3766) [`140b8b6`](https://github.com/likec4/likec4/commit/140b8b689466016f7159e6219c511fdcf734db5b) Thanks [@erendirek](https://github.com/erendirek)! - The "Convert to Markdown" quick fix keeps the text of strings with escapes: `'C:\\temp'` lost its backslash, and a string with three escaped quotes in a row became an invalid one

- [`e4d3e87`](https://github.com/likec4/likec4/commit/e4d3e877b8633945d34de8eb8eb19b5de4d68d5b) Thanks [@davydkov](https://github.com/davydkov)! - "Copy as PNG" is easier to find: added the "copy png" code lens above views, and the command to the "…" menu of the preview.

- [#3770](https://github.com/likec4/likec4/pull/3770) [`39d6023`](https://github.com/likec4/likec4/commit/39d6023676c45ad1ca45be2eaf0b3b3d292da8c7) Thanks [@MikeFTV](https://github.com/MikeFTV)! - Elements can be named `order` or `sizing` again (regression in 1.59.3)

- [`57979e9`](https://github.com/likec4/likec4/commit/57979e9ea95007cf1711e94e4e5e5349e196c005) Thanks [@davydkov](https://github.com/davydkov)! - Large workspaces, especially with many projects, open faster and update faster after an edit.
  
  Fixed views that stayed outdated after a change in a document shared between projects: now every project that includes the document is updated, not only the one that owns it.

- [#3719](https://github.com/likec4/likec4/pull/3719) [`084c08e`](https://github.com/likec4/likec4/commit/084c08e19ab6256fad46a4d13890b86b56ddddf9) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Formatting a tab-indented file with spaces now indents comments like the code around them, instead of keeping their tabs or moving them to the start of the line

- [#3697](https://github.com/likec4/likec4/pull/3697) [`a718bc5`](https://github.com/likec4/likec4/commit/a718bc5d8360ee55822c7e03b6116d8546921030) Thanks [@flaviomartil](https://github.com/flaviomartil)! - Tags no longer have to be declared in the specification upfront. Using a tag that is not declared yet, for example `#deprecated` on an element, declares it inline and adds it to the specification. Declare tags in the specification when you need to assign them a color; a specification declaration takes precedence over inline uses.

- [`f659ac2`](https://github.com/likec4/likec4/commit/f659ac22841eeb8170dcfdbfab9ef691ae829dd7) Thanks [@davydkov](https://github.com/davydkov)! - Memory use no longer grows without limit during long editing sessions, and is lower in workspaces with many projects.

- [`01fbaa7`](https://github.com/likec4/likec4/commit/01fbaa74ade2514ed60ca236435f193994e4c03a) Thanks [@davydkov](https://github.com/davydkov)! - Manual layouts are read only from the configured folder, not from its subfolders. Changes of a view are no longer hidden by an older layout of the same view in a subfolder, e.g. after changing `manualLayouts.outDir`.

- [#3715](https://github.com/likec4/likec4/pull/3715) [`58e889b`](https://github.com/likec4/likec4/commit/58e889b870000de94665f60cc35c3412a456b557) Thanks [@amandomv](https://github.com/amandomv)! - Keep the files of a nested project out of its parent project, so the same element, kind or view names in both are no longer reported as duplicates

- [#3563](https://github.com/likec4/likec4/pull/3563) [`b664a1e`](https://github.com/likec4/likec4/commit/b664a1e30110c490999414ca9fd25058ef5b0bd1) Thanks [@amandomv](https://github.com/amandomv)! - Style relationships by tag or kind in element views, see [#1234](https://github.com/likec4/likec4/issues/1234): `style relationship.tag = #critical { color red }` or `style relationship.kind = async { line dotted }`, inside a view or in the `views` block to cover every element view in it. Several targets can share one rule, separated by commas, and `!=` matches the relationships without the tag or kind.

- [`9bd0846`](https://github.com/likec4/likec4/commit/9bd0846d57444b11494e0d49406ba361df4d60d4) Thanks [@davydkov](https://github.com/davydkov)! - The VSCode extension keeps computed layouts on disk: they are available after a restart, and the editor, the MCP server and PNG export do not compute the same layouts again.

- [#3743](https://github.com/likec4/likec4/pull/3743) [`7f82d0a`](https://github.com/likec4/likec4/commit/7f82d0a3d56a9576bccae0dc4645cc9c4a3e22ea) Thanks [@clean99](https://github.com/clean99)! - `not` in a `where` predicate now applies only to the following condition or parenthesized group, not the rest of the expression: `not A and B` filters as `(not A) and B`, and `not A or B` as `(not A) or B`. Fixes [#3739](https://github.com/likec4/likec4/issues/3739).
- Updated dependencies [[`8e15e75`](https://github.com/likec4/likec4/commit/8e15e753ffc58f0dcb769abae9c8b933fbea5f6b), [`d055d90`](https://github.com/likec4/likec4/commit/d055d9090e648a8c6b2df184623cb21703e40bcb), [`a42ac21`](https://github.com/likec4/likec4/commit/a42ac21e05c997da3d3661936f3a42d77b01d2cc), [`9329f7d`](https://github.com/likec4/likec4/commit/9329f7d2657442ad0e36fdc4433b55673c5fd582), [`782a016`](https://github.com/likec4/likec4/commit/782a0164b4253879b79959e1ca87cb65fe4e6d38), [`47a3f8d`](https://github.com/likec4/likec4/commit/47a3f8dbc138c86bf3cdc50063ed581035e8a189), [`553240a`](https://github.com/likec4/likec4/commit/553240aa817287e0511012bfadaf54efd42d31eb), [`f127b6f`](https://github.com/likec4/likec4/commit/f127b6f3b47c3939ee9ad0f3e7995af742f36a29), [`e53ff56`](https://github.com/likec4/likec4/commit/e53ff563e5611406a783d9801cda0d0dd0402142), [`e5b578a`](https://github.com/likec4/likec4/commit/e5b578a95b5623aaaf50de292a5544f458cd204b), [`f659ac2`](https://github.com/likec4/likec4/commit/f659ac22841eeb8170dcfdbfab9ef691ae829dd7), [`aa21bb2`](https://github.com/likec4/likec4/commit/aa21bb287456758d0de509c138ff7033768e8943), [`b664a1e`](https://github.com/likec4/likec4/commit/b664a1e30110c490999414ca9fd25058ef5b0bd1)]:
  - @likec4/core@1.62.1
  - @likec4/generators@1.62.1
  - @likec4/layouts@1.62.1
  - @likec4/config@1.62.1
  - @likec4/log@1.62.1

## 1.62.0

### Patch Changes

- [#3630](https://github.com/likec4/likec4/pull/3630) [`8e14d01`](https://github.com/likec4/likec4/commit/8e14d01f06d4323b5a0339d4223a77981c3df41c) Thanks [@hanoii](https://github.com/hanoii)! - Add an optional third number to `autoLayout` that sets the space between top-level compounds, `autoLayout TopBottom 120 110 150`. A compound is an element shown with its children, a deployment node with its children, or a group. The space applies next to other compounds and elements on the same level, in element, dynamic and deployment views; compounds nested in another compound keep their spacing. Views without it keep their layout. Changing the layout direction or spacing in the diagram keeps a compound distance written in the source.

- [#3626](https://github.com/likec4/likec4/pull/3626) [`5a71bd3`](https://github.com/likec4/likec4/commit/5a71bd3d1480804e8390dfbba0867167d29ae7a2) Thanks [@amandomv](https://github.com/amandomv)! - Deployment views support `rank` blocks, like element views. `rank same` can align nodes in different zones, for example a database and its replica: `rank same { prod.eu.db, prod.us.dbReplica }`. An instance listed in a `rank` block is no longer aligned with the other instances of its element. Writing a model back to DSL also prints `rank` rules of element views now, instead of failing.

- [#3685](https://github.com/likec4/likec4/pull/3685) [`05efafe`](https://github.com/likec4/likec4/commit/05efafe05ff677f67186047814dcc531ca61a31a) Thanks [@MikeFTV](https://github.com/MikeFTV)! - A YAML front matter at the start of a Markdown file used by `descriptionFile` is no longer shown in the description.

- [#3632](https://github.com/likec4/likec4/pull/3632) [`afa9ee1`](https://github.com/likec4/likec4/commit/afa9ee1009297baddbf0ed37611b03c698b3c091) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Do not warn `Diff has no changes` on a part of a merged diff (for example one with only a title and description) when another part of the same diff has changes

- [#3639](https://github.com/likec4/likec4/pull/3639) [`386401e`](https://github.com/likec4/likec4/commit/386401ed0f550a2c10140ddf5e85555c5ba430b3) Thanks [@D0ktay](https://github.com/D0ktay)! - Dynamic views in a `diff` can use `navigateTo` to link to another view of the same diff.

- [#3673](https://github.com/likec4/likec4/pull/3673) [`f7228e8`](https://github.com/likec4/likec4/commit/f7228e8f5114e2f995c4349bc5e38677042fb10a) Thanks [@amandomv](https://github.com/amandomv)! - Element kinds in `specification` can define `metadata`. Every element of the kind gets it, and the element's own metadata wins key by key, also in models made with the `Builder`. Generating DSL from the model writes the metadata on the kind.

- [#3655](https://github.com/likec4/likec4/pull/3655) [`30c84de`](https://github.com/likec4/likec4/commit/30c84de117b5516dd6855bd39d51d51e109d4681) Thanks [@amandomv](https://github.com/amandomv)! - `extend` can set `description`, `summary` and `technology` of an element, and `description` and `technology` of a relationship, when they do not have them yet. Setting a field that the element or relationship already defines, or that another `extend` sets, is a validation error. A value that comes from the element or relationship kind is a default, and `extend` replaces it.
  
  Relationship `extend` now also matches a relationship whose title comes from its kind, so its tags, links and metadata are no longer dropped.

- [`b04575a`](https://github.com/likec4/likec4/commit/b04575add41fa28f54d821718e3261552902481a) Thanks [@davydkov](https://github.com/davydkov)! - Faster validation of large workspaces. Checking elements for duplicate names no longer re-scans every document of the project for each element, so validation time grows linearly with the model size.

- [#3700](https://github.com/likec4/likec4/pull/3700) [`90d8082`](https://github.com/likec4/likec4/commit/90d8082736935b7a35e86a0a1bfc2cb32571cf56) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Formatting no longer indents a comment twice when it follows a `link` without a title

- [#3702](https://github.com/likec4/likec4/pull/3702) [`8130e0e`](https://github.com/likec4/likec4/commit/8130e0e670e03c0e57f00572d323c24c4369f66e) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Formatter: indent a comment inside a multiline `include`/`exclude` list like the list items

- [#3703](https://github.com/likec4/likec4/pull/3703) [`526d3f7`](https://github.com/likec4/likec4/commit/526d3f7040c30d50d6659119a4feb54905122600) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Formatting now indents the body of `extend` on a relationship, like the body of `extend` on an element

- [#3631](https://github.com/likec4/likec4/pull/3631) [`ee06da4`](https://github.com/likec4/likec4/commit/ee06da4b95720cbf4bbe7c2b3a998a4debb25d73) Thanks [@davydkov](https://github.com/davydkov)! - Projects that have no files of their own and only use `include` paths are now listed with the other projects, so the app shows them instead of failing with `Unknown projectId`.

- [#3637](https://github.com/likec4/likec4/pull/3637) [`8e4dc7d`](https://github.com/likec4/likec4/commit/8e4dc7d615944188b348d888ddcd62751d5dc874) Thanks [@davydkov](https://github.com/davydkov)! - `LikeC4.fromWorkspace` and the Vite plugin accept `includeProjects` (a project id or a list of ids) to limit the instance to these projects. The whole workspace is still parsed, so imports from other projects keep working. With a single project, it is used when no project is given, and sources outside of every project belong to it.
  
  The Vite plugin accepts a ready `LikeC4` instance with the new `likec4` option, which respects included projects. The `languageServices` option is deprecated.
  
  CLI commands with `--project` now load the workspace limited to that project, and accept the path to the project folder in every command. Sources outside of every project are now part of the selected project.
  
  `ProjectsManager.defaultProjectId` can no longer be set; pass `workspaceSettings.includeProjects` when creating the language services instead.
- Updated dependencies [[`8e14d01`](https://github.com/likec4/likec4/commit/8e14d01f06d4323b5a0339d4223a77981c3df41c), [`cfe136a`](https://github.com/likec4/likec4/commit/cfe136a86079bd89fec98a832d87f46e00097f43), [`0ae42a3`](https://github.com/likec4/likec4/commit/0ae42a39f3734a4ad575a8547d4d7ce52a4b865d), [`2352083`](https://github.com/likec4/likec4/commit/23520837ab9846a9d33677338dcb87990caffb97), [`3e9c2fc`](https://github.com/likec4/likec4/commit/3e9c2fc4b8ba0795b526576dc38e586336d1ba86), [`5a71bd3`](https://github.com/likec4/likec4/commit/5a71bd3d1480804e8390dfbba0867167d29ae7a2), [`238cd87`](https://github.com/likec4/likec4/commit/238cd877182905cc035921ce3fdb8a328093dd91), [`f7228e8`](https://github.com/likec4/likec4/commit/f7228e8f5114e2f995c4349bc5e38677042fb10a), [`8796956`](https://github.com/likec4/likec4/commit/8796956c1b62104b49312f7c2c3854bd5b28f9c5), [`35b0036`](https://github.com/likec4/likec4/commit/35b00369b19907a6851d311dc6a4ddf27232e026), [`0ed6ae7`](https://github.com/likec4/likec4/commit/0ed6ae7ee430dae0e884a6043db085ea8e0b2b40), [`7945a71`](https://github.com/likec4/likec4/commit/7945a713a5e7ee0c2bada3852b07c3f4ca21a9d5), [`ea47358`](https://github.com/likec4/likec4/commit/ea47358a5e4a0519db3266c87560c9d424b4abe0), [`e65ce76`](https://github.com/likec4/likec4/commit/e65ce76338a01077b24b855978bd6bc697a1efcf), [`b71e4fe`](https://github.com/likec4/likec4/commit/b71e4fed18f00e672cb85b5ec495ce7d99e59662)]:
  - @likec4/core@1.62.0
  - @likec4/layouts@1.62.0
  - @likec4/generators@1.62.0
  - @likec4/config@1.62.0
  - @likec4/log@1.62.0

## 1.61.1

### Patch Changes

- [#3460](https://github.com/likec4/likec4/pull/3460) [`9cd23df`](https://github.com/likec4/likec4/commit/9cd23df2fb521b4a4ceb4742fbc9f247660bb550) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - A diff can introduce a dynamic view, including a sequence diagram. The view stays out of the model until the diff is applied. While the diff is selected, open it from "In this diff" in the sidebar. Apply moves the view into a `views` block.

- [#3556](https://github.com/likec4/likec4/pull/3556) [`27b3257`](https://github.com/likec4/likec4/commit/27b3257302ce40318b241b298e92825623e34391) Thanks [@amandomv](https://github.com/amandomv)! - Fix references to elements and deployment nodes added with `extend` in a project that includes another one. In a workspace with several projects they failed to resolve, depending on file names for nested targets and always for top-level ones.

- [#3573](https://github.com/likec4/likec4/pull/3573) [`0c3b152`](https://github.com/likec4/likec4/commit/0c3b152276de46705d6f47bf53e281d32a29e7c8) Thanks [@amandomv](https://github.com/amandomv)! - Elements and deployment nodes added with `extend` in a project that includes another one are now found by name inside another `extend` body, inside a `view of` view and through a deployed instance. Before, completion there could miss them, depending on which project was processed last.

- [#3595](https://github.com/likec4/likec4/pull/3595) [`2cd6b32`](https://github.com/likec4/likec4/commit/2cd6b32b02480093fd760ebaab94b566afbe0081) Thanks [@shubham-bodiwal](https://github.com/shubham-bodiwal)! - The formatter no longer flips `link: url` to `link : url` (and back) on every run. The same fix applies to metadata entries written as `key: value`.

- [#3578](https://github.com/likec4/likec4/pull/3578) [`1f8f1e7`](https://github.com/likec4/likec4/commit/1f8f1e7c2b777126ba3b649814d568e1cd5b219d) Thanks [@krish-goradia](https://github.com/krish-goradia)! - Hex colors made of digits only and starting with zero, like `#000000` or `#012345`, are now accepted in custom colors and tag colors. Before, they were reported as invalid and the color was dropped.
- Updated dependencies [[`4e082a2`](https://github.com/likec4/likec4/commit/4e082a2eb642cb4a323c6e5de2d6ff5e92cb3db6), [`9cd23df`](https://github.com/likec4/likec4/commit/9cd23df2fb521b4a4ceb4742fbc9f247660bb550), [`a7ff6e6`](https://github.com/likec4/likec4/commit/a7ff6e6f706246783105b0ff31535b29469bb393), [`1e9df9c`](https://github.com/likec4/likec4/commit/1e9df9cb4e4b1c14b8401678fc1e5886562663fe), [`71b60d8`](https://github.com/likec4/likec4/commit/71b60d80eb3f38228be491c1b2da4dbb82553e43), [`e6f5c74`](https://github.com/likec4/likec4/commit/e6f5c740f11e3f9fb40c7ded148c92d09b82916f), [`bfb426f`](https://github.com/likec4/likec4/commit/bfb426fb63cfe876460c97692a4712f4033cf534), [`55955d7`](https://github.com/likec4/likec4/commit/55955d7e20cbf5a6f8a377e4b68e50f0cd771ba3), [`f3362da`](https://github.com/likec4/likec4/commit/f3362dac2ba35f36a89df05d22a786fd9aa90706), [`30d96fc`](https://github.com/likec4/likec4/commit/30d96fcb6c26950bb8213e5cd1ce5abe59cc928c), [`dbd2e22`](https://github.com/likec4/likec4/commit/dbd2e224870f810587ecc1eb050da350f53faffb)]:
  - @likec4/generators@1.61.1
  - @likec4/core@1.61.1
  - @likec4/config@1.61.1
  - @likec4/layouts@1.61.1
  - @likec4/log@1.61.1

## 1.61.0

### Patch Changes

- [#3519](https://github.com/likec4/likec4/pull/3519) [`ac998d8`](https://github.com/likec4/likec4/commit/ac998d80731e01ffed58b9c7e779fc79a51abc80) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Accept `.c4` files saved with a UTF-8 byte order mark (BOM). Such files, which some Windows editors write by default, failed to parse with `unexpected character` at offset 0.

- [#3496](https://github.com/likec4/likec4/pull/3496) [`615a6d1`](https://github.com/likec4/likec4/commit/615a6d194299331fe361ae52087e638b590389a7) Thanks [@davydkov](https://github.com/davydkov)! - TypeScript and JavaScript project configs (`likec4.config.ts`, `.mts`, `.cts`, `.mjs`, `.cjs`, `.js`) are no longer experimental. They are now loaded with [jiti](https://github.com/unjs/jiti) instead of esbuild: loading no longer writes temporary `*.bundled_*.mjs` files next to your config, the VSCode extension loads configs faster and is smaller, and `esbuild` is no longer installed with `likec4`, `@likec4/lsp` and `@likec4/mcp`. If you use `@likec4/config` or `@likec4/language-server` directly, install `jiti` instead of `bundle-require` and `esbuild` to load non-JSON configs.
  
  Fixed: changes to a project config (for example, title or styles) were not applied to the model until the project files were edited.

- [#3354](https://github.com/likec4/likec4/pull/3354) [`aaa53f4`](https://github.com/likec4/likec4/commit/aaa53f42e7e3d20aa0cc85b7c63b4d2b1753738c) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Support styled and nested `group` boundaries around deployment nodes and instances in deployment views.

- [#3495](https://github.com/likec4/likec4/pull/3495) [`2f29031`](https://github.com/likec4/likec4/commit/2f29031acc36016d77502734923a0ef585051943) Thanks [@davydkov](https://github.com/davydkov)! - `diagrams()` is deprecated, use `layoutedModel()` instead. Manual layouts are applied by the views of the layouted model: `model.view(id).$layouted` returns the view with manual layout applied, `$view` returns the latest auto layout.
  
  The `likec4/fetchLayoutedModel` LSP request now returns the same data as `layoutedModel()`: views are auto-layouted and manual layouts are in `manualLayouts`. Use `LikeC4Model.create(model).view(id).$layouted` to get a view with manual layout applied.

- [#3317](https://github.com/likec4/likec4/pull/3317) [`aa82a7c`](https://github.com/likec4/likec4/commit/aa82a7c36f62ecf11c38ff567a18539eece001fa) Thanks [@paoValle](https://github.com/paoValle)! - Add `descriptionFile` to reference a markdown file as the description of an element, a relation or a view. The path is resolved relative to the `.c4` file that uses it and must stay inside the workspace. A file that cannot be read is reported as an error.

- [#3479](https://github.com/likec4/likec4/pull/3479) [`5918048`](https://github.com/likec4/likec4/commit/5918048ad85879b8dfd595c5cdfe49ce07db9d17) Thanks [@parse](https://github.com/parse)! - Export the syntax tree types as `ast` (type-only) from `likec4` and `@likec4/language-server`, so tools built on the language services can type the nodes they read, for example `import type { ast } from 'likec4'` and `ast.Relation`.

- [`a3558b3`](https://github.com/likec4/likec4/commit/a3558b394d62f44047c38d17c1f71308c55e5251) Thanks [@davydkov](https://github.com/davydkov)! - Relationship kinds in the model specification are no longer nested under `style`. Steps of dynamic views now take color, line and arrows from the relationship kind, and the description and title of a relationship kind are available in the exported model.

- [#3389](https://github.com/likec4/likec4/pull/3389) [`3928222`](https://github.com/likec4/likec4/commit/3928222677937716bec5fe3f0999362cbba0dd27) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Add Google Material Symbols support through the `md:` icon prefix.

- [#3478](https://github.com/likec4/likec4/pull/3478) [`15a32b8`](https://github.com/likec4/likec4/commit/15a32b8c4b32dd327a4e1d9a644a7e35607d876b) Thanks [@parse](https://github.com/parse)! - `locate` now honours `property` for elements and deployment nodes: it returns the range of the declaration that supplies that property (for example `technology`, `description`, `tags`, `metadata` or `links`) instead of the element name. An inline value after the name wins over the body, as in the model, a `descriptionFile` is located for `description`, and the name is still returned when the property is not declared.

- [#3491](https://github.com/likec4/likec4/pull/3491) [`3a4bb8b`](https://github.com/likec4/likec4/commit/3a4bb8bd62ff1ce2af560d6280622cd5908395c6) Thanks [@davydkov](https://github.com/davydkov)! - Link to elements and views from Markdown values: `[[cloud.api]]`, `[[cloud.api|label]]` and `[[view:index]]`. In the editor, typing `[[` suggests elements and views of the project, links are highlighted, broken links and unknown prefixes get a warning, and go to definition (Ctrl+click, F12) jumps to the element or view. Inside tables, write the label separator as `\\|`; a literal `[[` is written as `\\[[`.
  
  Implements [#2804](https://github.com/likec4/likec4/issues/2804).

- [#3382](https://github.com/likec4/likec4/pull/3382) [`d00fa0c`](https://github.com/likec4/likec4/commit/d00fa0ce7ed3402c087a4e6e6d58cb1451ea2b9e) Thanks [@davydkov](https://github.com/davydkov)! - Faster model updates while editing: parsed and computed models are cached and rebuilt only for affected projects.
  
  - Elements, views and styles with validation errors are now excluded from the model (previously they could leak into diagrams). Duplicated global styles and views are reported and excluded, as the order of documents is not deterministic.
  - Fix project importing elements from another project not picking up changes in the imported project.

- [#3366](https://github.com/likec4/likec4/pull/3366) [`ca1ba7b`](https://github.com/likec4/likec4/commit/ca1ba7b20116671ac1d2c3a71408d5e504e21989) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - Model diffs, see [discussion #1192](https://github.com/likec4/likec4/discussions/1192): new `diff` block, a named change set of the model (`remove` elements and relationships, `add` model elements, `extend` existing elements). The model stays as is: diffs are validated against it, and views can reference elements that a diff adds.

- [#3366](https://github.com/likec4/likec4/pull/3366) [`c313fb0`](https://github.com/likec4/likec4/commit/c313fb0ad5428e6cec5f752dcdf0d290a686b0dc) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - Model diffs: apply, discard and safe delete, see [discussion #1192](https://github.com/likec4/likec4/discussions/1192):
  
  - Apply or discard a diff: the `add` blocks are merged into the element definitions of the model files. Code actions in the editor, `likec4 diff list`, and `likec4 diff apply|discard [--dry-run]`.
  - Overlapping diffs (both change the same element or relationship, or one depends on the other) are reported on both diffs and never resolved automatically: applying an overlapping diff needs a confirmation (`--accept-overlaps`). Other diffs are never edited; the diffs an edit breaks are reported.
  - Safe delete: remove an element and everything that references it in one edit, with a dry run that reports relationships, deployed instances, affected views and orphans. Code action in the editor, `likec4 safe-delete [--dry-run]`, and the MCP tools `removal-impact` and `list-diffs`.

- [#3463](https://github.com/likec4/likec4/pull/3463) [`75e32e1`](https://github.com/likec4/likec4/commit/75e32e1e11cdcac0879357438eb22e03e5bb66e6) Thanks [@davydkov](https://github.com/davydkov)! - Reduce memory usage with library icons (don't create unnecessary AST nodes)

- [#3546](https://github.com/likec4/likec4/pull/3546) [`74005d3`](https://github.com/likec4/likec4/commit/74005d3269b8b73b22800bf24d92bfacbcf96889) Thanks [@davydkov](https://github.com/davydkov)! - Save a view as PNG from the CodeLens next to open preview (and from the command palette).

- [`e3d12de`](https://github.com/likec4/likec4/commit/e3d12deba102c952f9611529f058af3c122fe85f) Thanks [@davydkov](https://github.com/davydkov)! - The language server now watches project configs, manual layout snapshots and description files itself, using file change notifications from the editor. Any LSP client gets these updates, not only VS Code, and the CLI and Vite plugin handle changes the same way.
  
  - A changed description file (`descriptionFile`) updates the model in the editor.
  - Deleting, moving or copying a folder updates the documents inside it, removes its manual layouts, and reloads the projects it contained.
  - Saving a project config without actual changes (whitespace, comments) no longer rebuilds the project.
  - Applying model edits no longer fails in the browser (VS Code for the Web).
  
  `DidChangeSnapshotNotification` is removed from the language server protocol, the server no longer needs it.
- Updated dependencies [[`615a6d1`](https://github.com/likec4/likec4/commit/615a6d194299331fe361ae52087e638b590389a7), [`dcf8fef`](https://github.com/likec4/likec4/commit/dcf8fef824432db03c19ea5e30e218d7c2790e38), [`334f3b2`](https://github.com/likec4/likec4/commit/334f3b224663336ac822fa0f631fd8455dc459b7), [`129495d`](https://github.com/likec4/likec4/commit/129495d8a8b24a3189c5fdf84886ab7d4eb37b09), [`aaa53f4`](https://github.com/likec4/likec4/commit/aaa53f42e7e3d20aa0cc85b7c63b4d2b1753738c), [`773bd9c`](https://github.com/likec4/likec4/commit/773bd9ce38ec781849cd2d941b59b5ea1468af76), [`3928222`](https://github.com/likec4/likec4/commit/3928222677937716bec5fe3f0999362cbba0dd27), [`c5eaa85`](https://github.com/likec4/likec4/commit/c5eaa85423a74f43f3e233e3c2db5aade1b9ed12), [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f), [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f), [`3a4bb8b`](https://github.com/likec4/likec4/commit/3a4bb8bd62ff1ce2af560d6280622cd5908395c6), [`b7ebce3`](https://github.com/likec4/likec4/commit/b7ebce3c1cdd0f9d92ff284a82e09e07b76f935d), [`5d6ba6b`](https://github.com/likec4/likec4/commit/5d6ba6bc428fdbf6a224cdb2b65187ca162d8a45), [`6756c79`](https://github.com/likec4/likec4/commit/6756c790d86400b5b5dd2db7a749fe0c3ce0ab26), [`9d25f39`](https://github.com/likec4/likec4/commit/9d25f392183b02c5bb962af3a30065a986352501), [`ca1ba7b`](https://github.com/likec4/likec4/commit/ca1ba7b20116671ac1d2c3a71408d5e504e21989), [`c313fb0`](https://github.com/likec4/likec4/commit/c313fb0ad5428e6cec5f752dcdf0d290a686b0dc), [`9e106b8`](https://github.com/likec4/likec4/commit/9e106b8d205b589d49e9c72d2a80dcdfb74a4aa1), [`c15d556`](https://github.com/likec4/likec4/commit/c15d5560eeb5ac41f95bf2ccf96b0665437d6c69), [`d1f5178`](https://github.com/likec4/likec4/commit/d1f51781912a64284403e707f734379699acc385)]:
  - @likec4/config@1.61.0
  - @likec4/core@1.61.0
  - @likec4/generators@1.61.0
  - @likec4/layouts@1.61.0
  - @likec4/log@1.61.0

## 1.60.0

### Patch Changes

- [#3310](https://github.com/likec4/likec4/pull/3310) [`1fb8e00`](https://github.com/likec4/likec4/commit/1fb8e00a8324bcd4a691025b6228e445150dcc6a) Thanks [@davydkov](https://github.com/davydkov)! - Add new `agent` element shape

- [#3278](https://github.com/likec4/likec4/pull/3278) [`3e1abd7`](https://github.com/likec4/likec4/commit/3e1abd7365dfc2d2fa749415fbef64580ef71c75) Thanks [@alexhelkar](https://github.com/alexhelkar)! - Switch edge routing between `spline` and `ortho` from the diagram editor's layout panel. The choice is written to the view source as the `routing` property or as the `autoLayout` routing parameter, and stays available for views with a manual layout. Changing the auto-layout direction no longer drops a routing parameter set on the `autoLayout` rule.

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
- Updated dependencies [[`1fb8e00`](https://github.com/likec4/likec4/commit/1fb8e00a8324bcd4a691025b6228e445150dcc6a), [`3e1abd7`](https://github.com/likec4/likec4/commit/3e1abd7365dfc2d2fa749415fbef64580ef71c75), [`1c22fb0`](https://github.com/likec4/likec4/commit/1c22fb0bc42d9a0c7a9411efba39546aeeb55437), [`a25fcfa`](https://github.com/likec4/likec4/commit/a25fcfae8e47f3c5c3189b3e534a9c9be4a6aead), [`feb3f4e`](https://github.com/likec4/likec4/commit/feb3f4e4cacb9f456161145f97aeed7143160599), [`1332900`](https://github.com/likec4/likec4/commit/1332900ecc79a10aaa81c5aef2334c6a018974dc), [`2bf291e`](https://github.com/likec4/likec4/commit/2bf291e6deec01c679e62c881a394eb9a53c51cd), [`57c70ef`](https://github.com/likec4/likec4/commit/57c70ef0952cae0c31d53ef6f266495e92a7661c), [`3e1abd7`](https://github.com/likec4/likec4/commit/3e1abd7365dfc2d2fa749415fbef64580ef71c75)]:
  - @likec4/generators@1.60.0
  - @likec4/core@1.60.0
  - @likec4/layouts@1.60.0
  - @likec4/config@1.60.0
  - @likec4/log@1.60.0

## 1.59.4

### Patch Changes

- [#3227](https://github.com/likec4/likec4/pull/3227) [`4e6ee7a`](https://github.com/likec4/likec4/commit/4e6ee7afc526f3dcacd2b5fb03c9d669c3b78cad) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Deployment relationships now support the `<->` and `-[kind]<->` bidirectional syntax introduced in v1.59.3.

- [#3268](https://github.com/likec4/likec4/pull/3268) [`d26c5e4`](https://github.com/likec4/likec4/commit/d26c5e44a9b356cfff6b7105219db06fb7824ff8) Thanks [@cry999](https://github.com/cry999)! - Keep visual style edits inside the selected view when it has no style rules, including dynamic views and empty views that extend another view. This prevents duplicate shared styles and unintended changes to other views.

  Fixes [#3265](https://github.com/likec4/likec4/issues/3265).

- [`f0f3ec6`](https://github.com/likec4/likec4/commit/f0f3ec65212ff0bd0e7d2849d11bebeeeb070c90) Thanks [@davydkov](https://github.com/davydkov)! - Improve how edits made from the UI are written back to the source:

  - Element style rules are inserted inside the view body with correct indentation, and existing style properties are updated in place instead of drifting.
  - View tags are written as a complete set. Clearing the last tag removes the tags line, and `ViewChange.ChangeProperty` now takes `tags` instead of `tag: { add, remove }`.
  - Renaming a view no longer repeats the folder path it already lives in.
  - Elements no longer report tags that are missing from the specification, which could happen for imported elements. `LikeC4Model.tagsFromSpecification` returns all declared tags.

- [#3228](https://github.com/likec4/likec4/pull/3228) [`4caa142`](https://github.com/likec4/likec4/commit/4caa14264512d852e2ec115b99abbf4fd51d6abc) Thanks [@MandarinOptimizer](https://github.com/MandarinOptimizer)! - Honor editor workspace exclusions before traversing folders during project and model discovery, avoiding unnecessary scans of excluded generated files and runtime storage.
- Updated dependencies [[`4e6ee7a`](https://github.com/likec4/likec4/commit/4e6ee7afc526f3dcacd2b5fb03c9d669c3b78cad), [`add966b`](https://github.com/likec4/likec4/commit/add966b37a0df38e57b84181c3d67f973c099dd2), [`57c097c`](https://github.com/likec4/likec4/commit/57c097c53acdc28347922763aa39e96c3d4d8a5d), [`f0f3ec6`](https://github.com/likec4/likec4/commit/f0f3ec65212ff0bd0e7d2849d11bebeeeb070c90), [`4b59d64`](https://github.com/likec4/likec4/commit/4b59d6464a2ff347ffc6380037f5c5899a38b5de)]:
  - @likec4/core@1.59.4
  - @likec4/generators@1.59.4
  - @likec4/config@1.59.4
  - @likec4/layouts@1.59.4
  - @likec4/log@1.59.4

## 1.59.3

### Patch Changes

- [#3174](https://github.com/likec4/likec4/pull/3174) [`17c73c1`](https://github.com/likec4/likec4/commit/17c73c18f317641f14d339b70deb76bb3c20d4b2) Thanks [@kgeilmann](https://github.com/kgeilmann)! - Add `preview-view` MCP tool that renders a preview of a LikeC4 view defined by DSL text within the context of an existing project's real elements, without saving changes to disk. If the view ID matches an already existing view, an error is returned. This allows users to experiment with view definitions before adding them to the project.

- [#3150](https://github.com/likec4/likec4/pull/3150) [`0888635`](https://github.com/likec4/likec4/commit/0888635f3269978599d0fd724529f876332b362c) Thanks [@merlincat11](https://github.com/merlincat11)! - Add optional view order metadata for sorting sibling views in navigation.

- [#3215](https://github.com/likec4/likec4/pull/3215) [`39dc9cf`](https://github.com/likec4/likec4/commit/39dc9cfc729d2e92d9dd0bb4553ed5abca0a3e5d) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Allow escaping a forward slash in a title with `\/` so it doesn't create a view folder. This also applies to element titles, so `implicitViews` no longer split an auto-generated view into an unwanted subfolder when the element's title contains a slash.

- [#2949](https://github.com/likec4/likec4/pull/2949) [`dc7eba2`](https://github.com/likec4/likec4/commit/dc7eba24559706f2e41ee5f8bfd66e79363de435) Thanks [@ckeller42](https://github.com/ckeller42)! - Allow model relationships to use the documented `<->` and `-[kind]<->` syntax, preserve bidirectional semantics through styling and relationship extensions, and include/exclude them from either endpoint in view relationship expressions. Fixes [#2927](https://github.com/likec4/likec4/issues/2927).

- [#3146](https://github.com/likec4/likec4/pull/3146) [`945ac39`](https://github.com/likec4/likec4/commit/945ac390524a93df4a0a22670e73686d42c662c2) Thanks [@farhan523](https://github.com/farhan523)! - Fix keyword completions inserting the keyword twice (e.g. `modelmodel`) in editors other than VS Code. Snippet and property completions now provide an explicit text edit that replaces the typed prefix, instead of relying on the client to prefer it over the plain insert text.

- [#3151](https://github.com/likec4/likec4/pull/3151) [`603d274`](https://github.com/likec4/likec4/commit/603d2747f3a1c46c1cf84857b637c1fe56f511f9) Thanks [@bounce12340](https://github.com/bounce12340)! - Fix outline entries merging an element's kind into its name, such as `modelmodel`. The kind now renders in parentheses. Fixes [#3091](https://github.com/likec4/likec4/issues/3091)

- [#3143](https://github.com/likec4/likec4/pull/3143) [`31d2e10`](https://github.com/likec4/likec4/commit/31d2e101937d178155e9764eaa2b5ad773fc1a0b) Thanks [@ckeller42](https://github.com/ckeller42)! - Preserve imported project prefixes for scoped `view of` element views.

- [#3156](https://github.com/likec4/likec4/pull/3156) [`797907a`](https://github.com/likec4/likec4/commit/797907a50098c64f50c22ec301183140c38ac33f) Thanks [@ckeller42](https://github.com/ckeller42)! - Avoid overlapping-area warnings when multiple projects intentionally include the same shared folder. Nested or partially overlapping include paths still warn because those can make file ownership ambiguous. Fixes [#2973](https://github.com/likec4/likec4/issues/2973).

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

- [#3188](https://github.com/likec4/likec4/pull/3188) [`d3d597a`](https://github.com/likec4/likec4/commit/d3d597ad1cdfe3b8735744353518339c794b8d28) Thanks [@Phrogz](https://github.com/Phrogz)! - Allow saving and resetting manual layouts for implicit element views.
- Updated dependencies [[`0888635`](https://github.com/likec4/likec4/commit/0888635f3269978599d0fd724529f876332b362c), [`39dc9cf`](https://github.com/likec4/likec4/commit/39dc9cfc729d2e92d9dd0bb4553ed5abca0a3e5d), [`dc7eba2`](https://github.com/likec4/likec4/commit/dc7eba24559706f2e41ee5f8bfd66e79363de435), [`bdefe0b`](https://github.com/likec4/likec4/commit/bdefe0b4983a86518bf4a5359bd5ba1511c8473a), [`260ac73`](https://github.com/likec4/likec4/commit/260ac730bdfdeb5a27d4a23497b14ad3e2670de6), [`8a4a690`](https://github.com/likec4/likec4/commit/8a4a6905d5cfd63c1c2e443ea93ad86aba474d5e), [`5b09f1d`](https://github.com/likec4/likec4/commit/5b09f1d2880664635f40b2fb21781332144e75c9), [`61677a8`](https://github.com/likec4/likec4/commit/61677a8e5861f36c12e4f379f1623d9af455fa30)]:
  - @likec4/core@1.59.3
  - @likec4/generators@1.59.3
  - @likec4/config@1.59.3
  - @likec4/layouts@1.59.3
  - @likec4/log@1.59.3

## 1.59.2

### Patch Changes

- [#3135](https://github.com/likec4/likec4/pull/3135) [`1d2575a`](https://github.com/likec4/likec4/commit/1d2575a8abf1cdf48dde3e5f509a087b855b18f4) Thanks [@ckeller42](https://github.com/ckeller42)! - Fix dynamic views that reference imported elements from another project.

  Fixes [#2989](https://github.com/likec4/likec4/issues/2989)

- [#3114](https://github.com/likec4/likec4/pull/3114) [`4b5deac`](https://github.com/likec4/likec4/commit/4b5deac079439b3b6b3dd6eefa78acda2af6ea42) Thanks [@ckeller42](https://github.com/ckeller42)! - Allow dynamic view flow keywords such as `alt` to be used as metadata keys again.

  Fixes [#3110](https://github.com/likec4/likec4/issues/3110)

- Updated dependencies []:
  - @likec4/config@1.59.2
  - @likec4/core@1.59.2
  - @likec4/generators@1.59.2
  - @likec4/layouts@1.59.2
  - @likec4/log@1.59.2

## 1.59.1

### Patch Changes

- [#3107](https://github.com/likec4/likec4/pull/3107) [`3db77c8`](https://github.com/likec4/likec4/commit/3db77c8ee4134e211019c2c7571b1c188910951d) Thanks [@ckeller42](https://github.com/ckeller42)! - Project excludes now match Windows drive-letter URI paths, and workspace startup loads files from configured include paths.

  Fixes [#2546](https://github.com/likec4/likec4/issues/2546)

- Updated dependencies []:
  - @likec4/config@1.59.1
  - @likec4/core@1.59.1
  - @likec4/generators@1.59.1
  - @likec4/layouts@1.59.1
  - @likec4/log@1.59.1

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

- [#3093](https://github.com/likec4/likec4/pull/3093) [`196988d`](https://github.com/likec4/likec4/commit/196988d8a8fbbc3841200971233be6bda2b517be) Thanks [@ckeller42](https://github.com/ckeller42)! - Fix project `exclude` patterns so they also filter matching files loaded through `include.paths`.

- [#3058](https://github.com/likec4/likec4/pull/3058) [`56d26c1`](https://github.com/likec4/likec4/commit/56d26c1baec4b2ce78a31d22339b90d62452c901) Thanks [@Vinceveve](https://github.com/Vinceveve)! - Fix `EMFILE: too many open files, watch` crash in `likec4 serve`/`dev` on large repositories.

  The file watcher now honors the project's `exclude` patterns from `likec4.config.json`, consistent with how the source scan already filters files. Previously the watcher descended into every directory regardless of `exclude` (it only skipped `node_modules`/`.git` and non-`.c4` files), so on repositories where `.c4` files are a small fraction of a large tree it could exhaust the OS file-watch limit and crash on startup.

- Updated dependencies [[`76ef007`](https://github.com/likec4/likec4/commit/76ef007fd2fb0c6d52cedcdb3ef048a9f2a624c4), [`0994577`](https://github.com/likec4/likec4/commit/09945775fb0c4c64b79eae6f17ee0abce92ef8f1), [`9b9727f`](https://github.com/likec4/likec4/commit/9b9727fcd1201296c4d7e09f7446edd38669328a), [`d0a05fe`](https://github.com/likec4/likec4/commit/d0a05fe8e29105444762542c78c9861a13bfaff0), [`1814846`](https://github.com/likec4/likec4/commit/1814846f629971cec2a392222ab00c42abea47ed), [`061e687`](https://github.com/likec4/likec4/commit/061e6872ee80b1381d3ec047663a22d1ebe6bab5)]:
  - @likec4/core@1.59.0
  - @likec4/layouts@1.59.0
  - @likec4/generators@1.59.0
  - @likec4/config@1.59.0
  - @likec4/log@1.59.0

## 1.57.1

### Patch Changes

- [#2985](https://github.com/likec4/likec4/pull/2985) [`e2ad89e`](https://github.com/likec4/likec4/commit/e2ad89e6206af2ea51ac5b6dcf4aceee2e1e4dfc) Thanks [@farhan523](https://github.com/farhan523)! - Nested `parallel` blocks in dynamic views now produce a clear validation error (`Nested parallel blocks are not allowed`) instead of a cryptic parser error. The grammar is loosened to accept the nested form so the validator can attach a diagnostic to the inner block. Resolves [#988](https://github.com/likec4/likec4/issues/988).

- Updated dependencies [[`f2c0b57`](https://github.com/likec4/likec4/commit/f2c0b57485e912e85a986d5f89408a6039538ecc), [`8ad28c7`](https://github.com/likec4/likec4/commit/8ad28c777c76f294483c352180c7e3ea037eddfd), [`75e1510`](https://github.com/likec4/likec4/commit/75e1510def804bf9931bf222b03d1034e1181d04)]:
  - @likec4/core@1.57.1
  - @likec4/config@1.57.1
  - @likec4/generators@1.57.1
  - @likec4/layouts@1.57.1
  - @likec4/log@1.57.1

## 1.57.0

### Minor Changes

- [#2939](https://github.com/likec4/likec4/pull/2939) [`311b93d`](https://github.com/likec4/likec4/commit/311b93de360556b9583b901c5ad3d6692b9c9f03) Thanks [@galuszkak](https://github.com/galuszkak)! - Support expanding merged relationships into separate edges with the `multiple` flag. Set `multiple true` on a relationship kind in `specification`, or per-view via `with { multiple true }`, to show each relationship as its own edge with its own label instead of merging them into a single `[...]` edge. Resolves [#663](https://github.com/likec4/likec4/issues/663).

- [#2935](https://github.com/likec4/likec4/pull/2935) [`35ba3f6`](https://github.com/likec4/likec4/commit/35ba3f637e45fc1072646f646b3442b3235cc29d) Thanks [@Kiiv](https://github.com/Kiiv)! - feat: add `includeAncestors` property to deployment views to include all ancestors of visible nodes. Fix https://github.com/likec4/likec4/issues/1483

### Patch Changes

- [#2944](https://github.com/likec4/likec4/pull/2944) [`1c70ea0`](https://github.com/likec4/likec4/commit/1c70ea023adb628457269d8a9d932b88d4bc2887) Thanks [@ckeller42](https://github.com/ckeller42)! - Fix formatter preserving metadata arrays instead of converting them to strings.

- [#2948](https://github.com/likec4/likec4/pull/2948) [`9637876`](https://github.com/likec4/likec4/commit/96378760c468d10810d769fcfc7dcf6fef0dfc03) Thanks [@ckeller42](https://github.com/ckeller42)! - Fixes [#2932](https://github.com/likec4/likec4/issues/2932) by allowing reserved keywords such as `group` as metadata keys.

- Updated dependencies [[`b7ff481`](https://github.com/likec4/likec4/commit/b7ff48171a0812978857af3f9edbffc6bdfeac9f), [`783155b`](https://github.com/likec4/likec4/commit/783155bba49ec60485af2c7f420fbb28e893955c), [`311b93d`](https://github.com/likec4/likec4/commit/311b93de360556b9583b901c5ad3d6692b9c9f03), [`35ba3f6`](https://github.com/likec4/likec4/commit/35ba3f637e45fc1072646f646b3442b3235cc29d)]:
  - @likec4/layouts@1.57.0
  - @likec4/generators@1.57.0
  - @likec4/core@1.57.0
  - @likec4/config@1.57.0
  - @likec4/log@1.57.0

## 1.56.0

### Minor Changes

- [#2912](https://github.com/likec4/likec4/pull/2912) [`ace5b2e`](https://github.com/likec4/likec4/commit/ace5b2e5cd261f47bd2e93b6f495e2122ceef16d) Thanks [@Kiiv](https://github.com/Kiiv)! - Improve color palette used for element rendering to be more accurate with the color specified by the user. Fix https://github.com/likec4/likec4/issues/2101

### Patch Changes

- [#2904](https://github.com/likec4/likec4/pull/2904) [`935f6bb`](https://github.com/likec4/likec4/commit/935f6bb3fc42b88669bd8af65947a201f8e3d490) Thanks [@davydkov](https://github.com/davydkov)! - Support applying view changes without LSP connection (e.g. in vite-plugin/CLI mode)

- Updated dependencies [[`af34764`](https://github.com/likec4/likec4/commit/af3476421fd8938a897240ad6fd1c70068d1e070), [`ace5b2e`](https://github.com/likec4/likec4/commit/ace5b2e5cd261f47bd2e93b6f495e2122ceef16d), [`5f46082`](https://github.com/likec4/likec4/commit/5f460821526d851ef3bbf8be5a2bd749c2df6a8a)]:
  - @likec4/log@1.56.0
  - @likec4/core@1.56.0
  - @likec4/config@1.56.0
  - @likec4/layouts@1.56.0

## 1.55.1

### Patch Changes

- [#2897](https://github.com/likec4/likec4/pull/2897) [`41ee8b7`](https://github.com/likec4/likec4/commit/41ee8b715fabecf8022a3440c971adeea1e8f9a3) Thanks [@davydkov](https://github.com/davydkov)! - Allow using reserved keyword `relationship` as an identifier in LikeC4 DSL (i.e. as element kind)

- Updated dependencies []:
  - @likec4/core@1.55.1
  - @likec4/config@1.55.1
  - @likec4/layouts@1.55.1
  - @likec4/log@1.55.1

## 1.55.0

### Patch Changes

- [#2877](https://github.com/likec4/likec4/pull/2877) [`51adb85`](https://github.com/likec4/likec4/commit/51adb85ad1097cdd4c95f9082533c8b33b124a42) Thanks [@davydkov](https://github.com/davydkov)! - Extract MCP server and tools to `@likec4/mcp` package. This will allow us to reuse MCP server and tools in other projects, and also will make the codebase cleaner and more modular.

- [#2861](https://github.com/likec4/likec4/pull/2861) [`9687f89`](https://github.com/likec4/likec4/commit/9687f8974309de08001db3699e8712c7beac2b07) Thanks [@davydkov](https://github.com/davydkov)! - Add `likec4.exclude` VS Code setting to exclude files and folders from LikeC4 processing via glob patterns

- Updated dependencies [[`6b87578`](https://github.com/likec4/likec4/commit/6b87578486c821fdc1060d69867a10f3c7e6ca9b), [`f684e2f`](https://github.com/likec4/likec4/commit/f684e2fb59745fe62ac2b43c68f1e453ab884cc8), [`347b48f`](https://github.com/likec4/likec4/commit/347b48f7bb67e0a480e231d57c4feeca09b32383), [`9834ebb`](https://github.com/likec4/likec4/commit/9834ebbfa32bdcb40710aac9038839e9da70031e), [`c0048b6`](https://github.com/likec4/likec4/commit/c0048b6ca156508c893e072dfbf9d75bbe4dd8ad)]:
  - @likec4/core@1.55.0
  - @likec4/config@1.55.0
  - @likec4/layouts@1.55.0
  - @likec4/log@1.55.0

## 1.54.0

### Patch Changes

- [#2832](https://github.com/likec4/likec4/pull/2832) [`302f020`](https://github.com/likec4/likec4/commit/302f020e4e892d94159255a876da0119f9c8d9c9) Thanks [@davydkov](https://github.com/davydkov)! - Add `list-icons` CLI command to list all available built-in icons with `--format text|json` and `--group` filter options

- [#2845](https://github.com/likec4/likec4/pull/2845) [`06ca18f`](https://github.com/likec4/likec4/commit/06ca18f9f0d69602917ff90b65e165bd8edffb25) Thanks [@davydkov](https://github.com/davydkov)! - Fix element names starting with underscore followed by digit (e.g. `_1password`) being incorrectly rejected by the parser

  Fixes [#2836](https://github.com/likec4/likec4/issues/2836)

- Updated dependencies []:
  - @likec4/config@1.54.0
  - @likec4/core@1.54.0
  - @likec4/layouts@1.54.0
  - @likec4/log@1.54.0

## 1.53.0

### Minor Changes

- [#2769](https://github.com/likec4/likec4/pull/2769) [`39df42e`](https://github.com/likec4/likec4/commit/39df42e69d11a74cfbda94258321860d9437a3f7) Thanks [@galuszkak](https://github.com/galuszkak)! - Support `metadata` filtering in view predicates

  - Filter elements and relations by metadata key existence (`where metadata.key`) or value (`where metadata.key = 'value'`)
  - Works with `!=` for negation and supports `source.metadata` / `target.metadata` for relation participants

### Patch Changes

- Updated dependencies [[`22cde07`](https://github.com/likec4/likec4/commit/22cde07331a7d375d30c1220a1603576e8438735), [`39df42e`](https://github.com/likec4/likec4/commit/39df42e69d11a74cfbda94258321860d9437a3f7)]:
  - @likec4/config@1.53.0
  - @likec4/core@1.53.0
  - @likec4/layouts@1.53.0
  - @likec4/log@1.53.0

## 1.52.0

### Minor Changes

- [#2667](https://github.com/likec4/likec4/pull/2667) [`2c6a43d`](https://github.com/likec4/likec4/commit/2c6a43da4552dbd40473effba65c7b04e165a7f3) Thanks [@m9810223](https://github.com/m9810223)! - Add `likec4 format` (alias `fmt`) CLI command for formatting `.c4` source files

  - `@likec4/language-server` — add `format()` method to `LikeC4LanguageServices` with `projectIds`/`documentUris` filtering and LSP formatting options
  - `@likec4/language-services` — add `format()` method to `LikeC4` facade, translating project name strings to `ProjectId`
  - `likec4` — add `format` CLI command with `--check` mode for CI, `--project` and `--files` filtering

### Patch Changes

- [#2705](https://github.com/likec4/likec4/pull/2705) [`4d579d6`](https://github.com/likec4/likec4/commit/4d579d6990bd3f59fb8420d2adb0e246fd9dfdcc) Thanks [@davydkov](https://github.com/davydkov)! - Disable implicit views by default. Auto-generated scoped views for elements without explicit views are no longer created unless `"implicitViews": true` is set in the project config. To restore the previous behavior, add `"implicitViews": true` to your `likec4.json` configuration.

- [#2713](https://github.com/likec4/likec4/pull/2713) [`bc47423`](https://github.com/likec4/likec4/commit/bc474235cf31a7d42e8c4f25328a698bb7edefe3) Thanks [@davydkov](https://github.com/davydkov)! - Remove deprecated ManualLayoutV1 and related migration command

- Updated dependencies [[`4d579d6`](https://github.com/likec4/likec4/commit/4d579d6990bd3f59fb8420d2adb0e246fd9dfdcc), [`bc47423`](https://github.com/likec4/likec4/commit/bc474235cf31a7d42e8c4f25328a698bb7edefe3)]:
  - @likec4/config@1.52.0
  - @likec4/core@1.52.0
  - @likec4/layouts@1.52.0
  - @likec4/log@1.52.0

## 1.51.0

### Patch Changes

- [#2681](https://github.com/likec4/likec4/pull/2681) [`70e0f7d`](https://github.com/likec4/likec4/commit/70e0f7db20c0945d37a6b2f77ad9722abf4706ce) Thanks [@davydkov](https://github.com/davydkov)! - Deprecate `likec4-language-server` from `@likec4/language-server` package. Use `likec4 lsp` instead.

- [#2683](https://github.com/likec4/likec4/pull/2683) [`026ef4a`](https://github.com/likec4/likec4/commit/026ef4ab673f07669f460d4b075918f5045ecddd) Thanks [@davydkov](https://github.com/davydkov)! - Fix "View title cannot contain newlines" error when using implicit views with elements that have multi-line titles

  Fixes [#2669](https://github.com/likec4/likec4/issues/2669), [#2672](https://github.com/likec4/likec4/issues/2672)

- Updated dependencies []:
  - @likec4/core@1.51.0
  - @likec4/config@1.51.0
  - @likec4/layouts@1.51.0
  - @likec4/log@1.51.0

## 1.50.0

### Minor Changes

- [#2638](https://github.com/likec4/likec4/pull/2638) [`0587b66`](https://github.com/likec4/likec4/commit/0587b6609ec9eb372aa3ff8eae2fd3a82c789144) Thanks [@ckeller42](https://github.com/ckeller42)! - Add new MCP query tools: `query-graph`, `query-incomers-graph`, `query-outgoers-graph`, `query-by-metadata`, `query-by-tags`, `query-by-tag-pattern`, `find-relationship-paths`, `batch-read-elements`, `subgraph-summary`, and `element-diff`.

  Enhance `read-project-summary` to include serialized project `config` and extend project config schema with optional `metadata` field.

### Patch Changes

- [#2642](https://github.com/likec4/likec4/pull/2642) [`fe468d8`](https://github.com/likec4/likec4/commit/fe468d830544e6f0051ea2203ab137d46932d11e) Thanks [@davydkov](https://github.com/davydkov)! - Automatically derive element technology from icon name when not set explicitly.
  Elements with `aws:`, `azure:`, `gcp:`, or `tech:` icons will get a human-readable technology label
  (e.g. `tech:apache-flink` → "Apache Flink"). Can be disabled via `inferTechnologyFromIcon: false` in project config.

- [#2630](https://github.com/likec4/likec4/pull/2630) [`68ab5f6`](https://github.com/likec4/likec4/commit/68ab5f6652b43f2f6e52fd3cd2736cdc3672e3cf) Thanks [@sraphaz](https://github.com/sraphaz)! - Draw.io export alignment; cross-platform postpack; language-server worker.

  - **Draw.io export:** Generators and CLI export views to Draw.io (.drawio); round-trip comment blocks (layout, stroke, waypoints) and postpack behavior only. No import/parser in this PR.
  - **Postpack:** `likec4ops postpack` copies packed tgz to package.tgz (cross-platform); all packages use it instead of `cp` so pack/lint:package works on Windows.
  - **Language-server:** Safe error stringification in browser worker for oxlint.

- [#2648](https://github.com/likec4/likec4/pull/2648) [`5ce02f8`](https://github.com/likec4/likec4/commit/5ce02f8e1fa437c3f7597a546ae3b08515712ac1) Thanks [@davydkov](https://github.com/davydkov)! - Auto-generate scoped views for elements without explicit views, enabling drill-down navigation out of the box. Configurable via `implicitViews` option in project config (enabled by default).

- Updated dependencies [[`fe468d8`](https://github.com/likec4/likec4/commit/fe468d830544e6f0051ea2203ab137d46932d11e), [`5ce02f8`](https://github.com/likec4/likec4/commit/5ce02f8e1fa437c3f7597a546ae3b08515712ac1), [`0587b66`](https://github.com/likec4/likec4/commit/0587b6609ec9eb372aa3ff8eae2fd3a82c789144)]:
  - @likec4/core@1.50.0
  - @likec4/config@1.50.0
  - @likec4/layouts@1.50.0
  - @likec4/log@1.50.0

## 1.49.0

### Patch Changes

- [#2624](https://github.com/likec4/likec4/pull/2624) [`507bab3`](https://github.com/likec4/likec4/commit/507bab30cf9e30450cedfc4b27f67718a387b2e7) Thanks [@davydkov](https://github.com/davydkov)! - Enhanced hover tooltips in editor now show relationship counts and clickable links to views containing the element

- [#2620](https://github.com/likec4/likec4/pull/2620) [`39447c5`](https://github.com/likec4/likec4/commit/39447c5f59ce2466cc7a01f7bc5aaef4cb6fcb45) Thanks [@davydkov](https://github.com/davydkov)! - Internal restructuring for better maintainability:

  - `@likec4/language-services` - for cross-platform language services initialization
  - `@likec4/react` - bundled version of `@likec4/diagram`
  - `@likec4/vite-plugin` - to separate concerns

- [`12d472b`](https://github.com/likec4/likec4/commit/12d472b19f75a400fb4452cfb9d1be9392792118) Thanks [@davydkov](https://github.com/davydkov)! - Fix title inheritance from specification, closes [#2580](https://github.com/likec4/likec4/issues/2580)

- [`731a6cb`](https://github.com/likec4/likec4/commit/731a6cb278ef6bc06280bf1ba3b2d8f79c7d7fe6) Thanks [@davydkov](https://github.com/davydkov)! - Add notes to the elements and relationships using `with`. Example:

  ```likec4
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

- [`1c6e427`](https://github.com/likec4/likec4/commit/1c6e4273d96774b5c5c7ee52047539e15bb265e2) Thanks [@davydkov](https://github.com/davydkov)! - Fix MCP server initialization and be stateless (according to suggestion in https://github.com/likec4/likec4/security/dependabot/179)

- Updated dependencies [[`3f28e65`](https://github.com/likec4/likec4/commit/3f28e65162d895a5afd3b61e3dcf1c0c9d67c661), [`f42c046`](https://github.com/likec4/likec4/commit/f42c046cd4bf1a3f4037cb2020268e729f018300), [`507bab3`](https://github.com/likec4/likec4/commit/507bab30cf9e30450cedfc4b27f67718a387b2e7), [`39447c5`](https://github.com/likec4/likec4/commit/39447c5f59ce2466cc7a01f7bc5aaef4cb6fcb45), [`e10ea04`](https://github.com/likec4/likec4/commit/e10ea04bd2119b83cbd4c625640e63cd6e3f2e96), [`731a6cb`](https://github.com/likec4/likec4/commit/731a6cb278ef6bc06280bf1ba3b2d8f79c7d7fe6)]:
  - @likec4/config@1.49.0
  - @likec4/core@1.49.0
  - @likec4/layouts@1.49.0
  - @likec4/log@1.49.0

## 1.48.0

### Minor Changes

- [`68c6bf2`](https://github.com/likec4/likec4/commit/68c6bf286536e39ec316db906a425e2bfc852a83) Thanks [@davydkov](https://github.com/davydkov)! - Add icon customization options

  - Add iconColor, iconSize, and iconPosition properties to element styles
  - Support icon positioning (left, right, top, bottom) in diagrams and layouts
  - Enable custom icon colors and sizes in element specifications

### Patch Changes

- [`545b58a`](https://github.com/likec4/likec4/commit/545b58a34a44cff906f8a1b5335e32f662272c0c) Thanks [@davydkov](https://github.com/davydkov)! - Fix issue where including additional directories in project stopped working, closing #2555

- [`fdcfb0e`](https://github.com/likec4/likec4/commit/fdcfb0e75c10b9253b85c05fabeace9efae74c74) Thanks [@davydkov](https://github.com/davydkov)! - Improve cache management in ProjectsManager and ManualLayouts

- [`46938b1`](https://github.com/likec4/likec4/commit/46938b10aa189a8faf7338ff7ea845d92fc4d9dc) Thanks [@davydkov](https://github.com/davydkov)! - Add project update listeners and notifications to ProjectsManager. Introduced `DidChangeProjectsNotification` to LSP Protocol.

- Updated dependencies [[`c333592`](https://github.com/likec4/likec4/commit/c333592b6342dc4a726864e970c8056bc65fafa8), [`68c6bf2`](https://github.com/likec4/likec4/commit/68c6bf286536e39ec316db906a425e2bfc852a83), [`9aa59c8`](https://github.com/likec4/likec4/commit/9aa59c81f40ac948b32842a265bfdfe48d21bddf), [`c186a08`](https://github.com/likec4/likec4/commit/c186a082c6fbb26d2b5169a9c28ca51e540622f6), [`6677d12`](https://github.com/likec4/likec4/commit/6677d124aaf6c45fb1456ce66a5c538634fe5fa0), [`c12f7a1`](https://github.com/likec4/likec4/commit/c12f7a108c19418403f5afc0c06c1e25565f6bf2), [`6ab5089`](https://github.com/likec4/likec4/commit/6ab5089fc2c1ce472fa5f5a471061056676e5546)]:
  - @likec4/core@1.48.0
  - @likec4/layouts@1.48.0
  - @likec4/config@1.48.0
  - @likec4/log@1.48.0

## 1.47.0

### Patch Changes

- [`817d159`](https://github.com/likec4/likec4/commit/817d159df509b50963ef135c218936c35c460ab1) Thanks [@davydkov](https://github.com/davydkov)! - Completions for project name in `import` statements

- [`be5326a`](https://github.com/likec4/likec4/commit/be5326a029c4f295cdd2bcf34dfa4a928dd9b948) Thanks [@davydkov](https://github.com/davydkov)! - Updated MCP SDK

- [#2521](https://github.com/likec4/likec4/pull/2521) [`de2b294`](https://github.com/likec4/likec4/commit/de2b2942322f1a1b0ce4822e40c997ba3fff9e15) Thanks [@davydkov](https://github.com/davydkov)! - - Add two new shapes: `document` and `bucket`

  - Apply border style to element node (previously it was applied to compound nodes and groups), closes [#2502](https://github.com/likec4/likec4/issues/2502)

- [#2521](https://github.com/likec4/likec4/pull/2521) [`8a15bb6`](https://github.com/likec4/likec4/commit/8a15bb6acde616eae65891d3dc73ff19eb0d5ffc) Thanks [@davydkov](https://github.com/davydkov)! - Improve reloading and updating projects

## 1.46.4

### Patch Changes

- [#2506](https://github.com/likec4/likec4/pull/2506) [`39dcb77`](https://github.com/likec4/likec4/commit/39dcb77328310970f5d254e5a55f84a7a534524f) - Fixed "exclude" option in project configuration (it was working only with "\*\*/" prefix)

## 1.46.3

### Patch Changes

- [#2495](https://github.com/likec4/likec4/pull/2495) [`d91e69c`](https://github.com/likec4/likec4/commit/d91e69c988b0e430215ada8b38d40f63821750db) Thanks [@davydkov](https://github.com/davydkov)! - Corrected resolution of project's included documents

- [#2493](https://github.com/likec4/likec4/pull/2493) [`5c5c33c`](https://github.com/likec4/likec4/commit/5c5c33ca615bb8b79592c688b9ab0e53bf9d55dc) Thanks [@renovate](https://github.com/apps/renovate)! - update chokidar to v5

- [#2495](https://github.com/likec4/likec4/pull/2495) [`aa7340c`](https://github.com/likec4/likec4/commit/aa7340c882a147cf7f659a1f93d10e1d137711d5) Thanks [@davydkov](https://github.com/davydkov)! - Remove workspace locks in ProjectsManager, as they lead to race conditions during extension activation. Fixes [#2466](https://github.com/likec4/likec4/issues/2466)

## 1.46.2

### Patch Changes

- [#2476](https://github.com/likec4/likec4/pull/2476) [`9c5779d`](https://github.com/likec4/likec4/commit/9c5779d872d8de353adf706d1a0edbbcd8bb9671) Thanks [@davydkov](https://github.com/davydkov)! - Deployment nodes name is wrong derived from instanceOf, fixes #2387
