## [1.62.0](https://github.com/likec4/likec4/compare/v1.61.1...v1.62.0) (2026-12-16)

### 🚀 Features

- **Customizable Projects Overview**:\
  Hide projects, group them into nested frames, order the frames, color frames and projects from metadata, and draw orthogonal edges: set `projectsOverview` in `likec4.app.config.ts`. The side panel can show or hide frames and edge bundles, show only one frame, search projects, highlight a project with its neighbors, and show edge counts and a color legend. The overview exports to the same formats as other views (PNG, JPG, DOT, D2, Mermaid, PlantUML and Draw.io, controlled by `webapp.exportFormats`), and zooming a large overview no longer drops frames. Thanks [@edeak-jsq](https://github.com/edeak-jsq) [#3616](https://github.com/likec4/likec4/pull/3616)

- **Search Relationships**:\
  Search lists relationships next to elements and views. They match by title, technology, kind, description or either endpoint, and `#tag`, `kind:` and `meta:` filter them too. Picking one opens the view that shows it, or lets you choose when there are several. Tags in the relationship popover open search, like element tags do. Search also stays fast on models with thousands of elements and relationships, and keeps its state when you navigate between views. Thanks [@amandomv](https://github.com/amandomv) [#3625](https://github.com/likec4/likec4/pull/3625), [#3650](https://github.com/likec4/likec4/pull/3650)

- **Elements Tab and Structure in Context**:\
  The landing page of a single-project workspace has an Elements tab next to Views: every element with its kind, parent, technology, tags, relationship counts and the views it appears in, with filters by kind or text and for elements that are in no view. Implements [#3591](https://github.com/likec4/likec4/issues/3591). The Structure tab in element details shows the ancestors, siblings and nested elements, and clicking a row opens that element in the same card. Implements [#3597](https://github.com/likec4/likec4/issues/3597). Thanks [@amandomv](https://github.com/amandomv) [#3613](https://github.com/likec4/likec4/pull/3613), [#3671](https://github.com/likec4/likec4/pull/3671)

- **Space Between Compounds**:\
  `autoLayout` takes an optional third number that sets the space between top-level compounds (elements and deployment nodes shown with their children, and groups): `autoLayout TopBottom 120 110 150`. It works in element, dynamic and deployment views; views without it keep their layout. Implements [#3629](https://github.com/likec4/likec4/issues/3629). Thanks [@hanoii](https://github.com/hanoii) [#3630](https://github.com/likec4/likec4/pull/3630)

- **`rank` in Deployment Views**:\
  Deployment views support `rank` blocks, like element views. `rank same` can align nodes in different zones, for example a database and its replica: `rank same { prod.eu.db, prod.us.dbReplica }`. Implements [#3596](https://github.com/likec4/likec4/issues/3596). Thanks [@amandomv](https://github.com/amandomv) [#3626](https://github.com/likec4/likec4/pull/3626)

- **Metadata on Element Kinds**:\
  Element kinds in `specification` can define `metadata`. Every element of the kind gets it, and the element's own metadata wins key by key, also in models made with the `Builder`. Thanks [@amandomv](https://github.com/amandomv) [#3673](https://github.com/likec4/likec4/pull/3673)

- **More Fields in `extend`**:\
  `extend` can set `description`, `summary` and `technology` of an element, and `description` and `technology` of a relationship, when they do not have them yet. Values that come from the kind are defaults, and `extend` replaces them; setting a field that is already defined is a validation error. Relationship `extend` also matches a relationship whose title comes from its kind. Implements [#3194](https://github.com/likec4/likec4/issues/3194). Thanks [@amandomv](https://github.com/amandomv) [#3655](https://github.com/likec4/likec4/pull/3655)

- **Finer Editing of Orthogonal Relationships**:\
  In views with `routing ortho`, a corner next to the one you drag, on the same straight stretch, moves with it, so the stretch stays straight (hold Alt, or Option on macOS, to move one corner alone). Dragging the corner next to an element moves the point where the relationship leaves or enters that element, and edited relationships that leave an element side by side no longer cross each other next to it. Thanks [@alexhelkar](https://github.com/alexhelkar) [#3636](https://github.com/likec4/likec4/pull/3636)

- **Dynamic View Walkthrough**:\
  The walkthrough always uses the step outline, in both the Diagram and the Sequence variant, with the steps, the notes of the current step and the nested flows. It replaces the controls in the top bar, the separate notes panel and the orange frame for parallel steps, and animates more smoothly. The panel can be resized by dragging its right edge, opens wider on large screens, and remembers its width, implements [#3645](https://github.com/likec4/likec4/issues/3645). Thanks [@D0ktay](https://github.com/D0ktay) [#3656](https://github.com/likec4/likec4/pull/3656), [#3692](https://github.com/likec4/likec4/pull/3692), [#3695](https://github.com/likec4/likec4/pull/3695)

- **MCP Server over HTTP: OAuth, Allowed Origins and Read-Only Mode**:\
  `likec4 mcp --http --auth-issuer <url> --auth-resource <url>` requires an access token of your authorization server, and MCP clients start the sign-in from the protected resource metadata (see also `--auth-audience`, `--auth-client-ids` and `--auth-scopes`). `--allowed-origins` restricts the browser origins that may call the server. `--read-only` does not register the tools and prompts that write to the workspace. `likec4-mcp` accepts the same flags, and without them nothing changes. Thanks [@parisni](https://github.com/parisni) [#3708](https://github.com/likec4/likec4/pull/3708), [#3680](https://github.com/likec4/likec4/pull/3680), [#3681](https://github.com/likec4/likec4/pull/3681)

- **VS Code Runs Servers with the Bundled Node.js**:\
  The extension runs the language server and the MCP server with Node.js bundled with the IDE, so Node.js does not have to be installed. If the bundled version is older than 24, the extension uses `node` from PATH; `likec4.node.path` still takes precedence. The extension now requires VS Code 1.107 or newer, also for the editors based on VS Code. [#3710](https://github.com/likec4/likec4/pull/3710)

- **Faster PNG Exports**:\
  `likec4 export png` and `likec4 export jpg` start one browser for all projects and capture views in parallel; `--concurrency` (`-j`) sets how many at once (default 4). If some views fail, the export finishes all projects first and then reports the failures. **Save as PNG** and **Copy as PNG** in VS Code keep the CLI and browser open between exports (`likec4.export.sessionTimeout`, default 10 minutes), using the new `likec4 export png --session`. [#3631](https://github.com/likec4/likec4/pull/3631), [#3643](https://github.com/likec4/likec4/pull/3643)

- **Limit LikeC4 to Selected Projects**:\
  `LikeC4.fromWorkspace` and the Vite plugin accept `includeProjects` (a project id or a list of ids). The whole workspace is still parsed, so imports from other projects keep working, but validation errors in other projects no longer block hot reload. CLI commands with `--project` load the workspace limited to that project and accept the path to the project folder. The Vite plugin also accepts a ready `LikeC4` instance with the new `likec4` option; `languageServices` is deprecated. [#3637](https://github.com/likec4/likec4/pull/3637)

- **New UI Customization API (experimental)**:\
  The customization file default-exports `createCustomization({ components })`, and the overrides are defined with `customizeComponents`, which takes the same object or the `wrap` function as before. `defineCustomComponents` and `CustomizationProvider` are removed, `LogoSvg` is renamed to `Logo`, and `LogoIconSvg` to `LogoIcon`. The edge primitives (`EdgeContainer`, `EdgePath`, `EdgeLabel`, …) are exported from `@likec4/diagram/custom` and `likec4/react`. To migrate, replace `defineCustomComponents(…)` with `createCustomization({ components: customizeComponents(…) })`. [#3637](https://github.com/likec4/likec4/pull/3637)

- **Faster and More Predictable Navigation**:\
  Pages of the app re-render less, the browser tab title shows the view and the project, and an unknown project in the URL shows "not found" instead of opening the first project. Switching between projects fits the diagram of the new project. The sidebar with the diagrams tree is removed: use search (`Ctrl+K` / `/`) or the project overview to open views. In the navigation panel, clicking a folder in the breadcrumbs toggles the views list, and search matches folder paths. [#3648](https://github.com/likec4/likec4/pull/3648)

- **Faster Large Models**:\
  Building a model, computing its views and checking for duplicate names now take time linear in the model size, so workspaces with thousands of elements are several times faster to build.

- **`code-to-likec4` Skill**:\
  A new agent skill scans an existing TypeScript/JavaScript, Python or Java codebase and generates a validated LikeC4 model. Java support covers types, imports and Spring MVC routes, implements [#3691](https://github.com/likec4/likec4/issues/3691). Thanks [@LiberiFatali](https://github.com/LiberiFatali) [#3506](https://github.com/likec4/likec4/pull/3506), [@alphaNumericEntity](https://github.com/alphaNumericEntity) [#3701](https://github.com/likec4/likec4/pull/3701)

- **JetBrains IDEs**:\
  Documented the setup of the standalone language server (`@likec4/lsp`) in JetBrains IDEs. Thanks [@flaviomartil](https://github.com/flaviomartil) [#3698](https://github.com/likec4/likec4/pull/3698)

- **API Changes**:\
  Styles use Panda CSS 2: if you run Panda yourself with `@likec4/style-preset`, upgrade to Panda 2 and add `@pandacss/preset-base` to `presets`. The `likec4.walkthrough.parallelFrame` color token is removed. `flow` of a layouted dynamic view is required, and `isDynamicViewWithFlow` is removed, use `isDynamicView`; `parallelAreas` in the sequence layout, the `seq-parallel` node and the `seqParallel` node renderer are removed too. `ProjectsManager.defaultProjectId` can no longer be set, use `workspaceSettings.includeProjects`. `LikeC4Diagram` and `StaticLikeC4Diagram` accept a `projectId`, and the `navigateTo` event includes the project id. `IconRendererProvider` can be nested, and `likec4:icons` exports `loadProjectIcons(projectId)`. `LikeC4` adds `syncDocumentsFromDisk()`, and `getErrors`, `getWarnings`, `hasErrors` and `printErrors` accept `{ scope: 'included' }`. [#3637](https://github.com/likec4/likec4/pull/3637), [#3643](https://github.com/likec4/likec4/pull/3643), [#3644](https://github.com/likec4/likec4/pull/3644), [#3648](https://github.com/likec4/likec4/pull/3648), [#3694](https://github.com/likec4/likec4/pull/3694), [#3695](https://github.com/likec4/likec4/pull/3695)

### 🐞 Bug Fixes

- Fixed `include * -> X where …` and `include X -> * where …` dropping relationships that start or end at an element nested inside `X`, closes [#2033](https://github.com/likec4/likec4/issues/2033). Thanks [@amandomv](https://github.com/amandomv) [#3600](https://github.com/likec4/likec4/pull/3600)
- Fixed deployment views ignoring `with { ... }` on element predicates, closes [#3523](https://github.com/likec4/likec4/issues/3523). Thanks [@chiliec](https://github.com/chiliec) [#3547](https://github.com/likec4/likec4/pull/3547)
- Fixed relationship `with` properties not applied in deployment views when `where` matches the logical element kind of a deployed instance, closes [#3661](https://github.com/likec4/likec4/issues/3661). Thanks [@zichen0116](https://github.com/zichen0116) [#3669](https://github.com/likec4/likec4/pull/3669)
- Fixed the relationship popover in deployment views not showing the full target of a relationship to an element inside an instance, closes [#3670](https://github.com/likec4/likec4/issues/3670). Thanks [@amandomv](https://github.com/amandomv) [#3674](https://github.com/likec4/likec4/pull/3674)
- Fixed the whole view failing when Graphviz could not route an edge (`triangulation failed`): the edge is drawn as a straight line, with a warning. Thanks [@parisni](https://github.com/parisni) [#3682](https://github.com/likec4/likec4/pull/3682)
- Fixed compare views marking the steps of a dynamic view after an inserted one as modified or added, closes [#3620](https://github.com/likec4/likec4/issues/3620). Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3633](https://github.com/likec4/likec4/pull/3633)
- Fixed the "As-is" compare view showing an icon, technology or description that is added only by the diff, closes [#3677](https://github.com/likec4/likec4/issues/3677). Thanks [@bardrop](https://github.com/bardrop) [#3678](https://github.com/likec4/likec4/pull/3678)
- Fixed the `Diff has no changes` warning on a part of a merged diff when another part has changes, closes [#3622](https://github.com/likec4/likec4/issues/3622). Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3632](https://github.com/likec4/likec4/pull/3632)
- Fixed `navigateTo` in dynamic views of a `diff` not resolving other views of the same diff, closes [#3621](https://github.com/likec4/likec4/issues/3621). Thanks [@D0ktay](https://github.com/D0ktay) [#3639](https://github.com/likec4/likec4/pull/3639)
- Fixed `likec4 start` saying that a dynamic view introduced by a `diff` does not exist. Thanks [@D0ktay](https://github.com/D0ktay) [#3640](https://github.com/likec4/likec4/pull/3640)
- Fixed the walkthrough crashing on a dynamic view with a manual layout saved before v1.59: a clear error asks to reset the manual layout or sync it with the latest. [#3694](https://github.com/likec4/likec4/pull/3694)
- Fixed projects that only use `include` paths failing with `Unknown projectId`. [#3631](https://github.com/likec4/likec4/pull/3631)
- Fixed server-rendered pages (for example, Astro or Starlight) keeping the old model until the dev server was restarted, closes [#2562](https://github.com/likec4/likec4/issues/2562). Thanks [@amandomv](https://github.com/amandomv) [#3614](https://github.com/likec4/likec4/pull/3614)
- Fixed `likec4:single-project` and `likec4:react` keeping the previous project when projects are added, removed or renamed in dev mode. [#3631](https://github.com/likec4/likec4/pull/3631)
- Fixed types of `likec4:*` virtual modules, where `LikeC4Model` resolved to `any`. [#3648](https://github.com/likec4/likec4/pull/3648)
- Fixed nodes appearing without icons first, also in exported images. [#3637](https://github.com/likec4/likec4/pull/3637)
- Fixed a long relationship technology making the edge label very wide: it is cut with an ellipsis, and the full text appears on hover.
- Fixed long relationship metadata running past the edge of its tooltip, closes [#3651](https://github.com/likec4/likec4/issues/3651). Thanks [@amandomv](https://github.com/amandomv) [#3652](https://github.com/likec4/likec4/pull/3652)
- Fixed the color scheme toggle opening a "Project not found" page when the page is opened with `?theme=light` or `?theme=dark`. Thanks [@elennaro](https://github.com/elennaro) [#3667](https://github.com/likec4/likec4/pull/3667)
- Fixed the editor lock state and the "Apply semantic layout" busy indicator showing a stale value after the editor starts or restarts. [#3696](https://github.com/likec4/likec4/pull/3696)
- Fixed the PlantUML preview sending its source to the D2 URL of Kroki: it has its own `VITE_KROKI_PUML_SVG_URL`, closes [#3665](https://github.com/likec4/likec4/issues/3665). Thanks [@efemelar](https://github.com/efemelar) [#3666](https://github.com/likec4/likec4/pull/3666)
- Fixed D2 export failing to compile when a title contains `$`, like `Shop $5`. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3689](https://github.com/likec4/likec4/pull/3689)
- Fixed YAML front matter of a Markdown file used by `descriptionFile` being shown in the description, closes [#3683](https://github.com/likec4/likec4/issues/3683). Thanks [@MikeFTV](https://github.com/MikeFTV) [#3685](https://github.com/likec4/likec4/pull/3685)
- Fixed tables, `~~strikethrough~~` and task lists showing as raw Markdown in plain text of descriptions, which is used in search and to size elements. Thanks [@bardrop](https://github.com/bardrop) [#3627](https://github.com/likec4/likec4/pull/3627)
- Fixed the formatter not indenting the body of `extend` on a relationship, and misplacing comments after a `link` without a title and inside multiline `include`/`exclude` lists. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3700](https://github.com/likec4/likec4/pull/3700), [#3702](https://github.com/likec4/likec4/pull/3702), [#3703](https://github.com/likec4/likec4/pull/3703)


## [1.61.1](https://github.com/likec4/likec4/compare/v1.61.0...v1.61.1) (2026-11-23)

### 🚀 Features

- **Redesigned Projects Overview**:\
  In a multi-project workspace, projects open as cards by default, with the contact person, the folder in the workspace and the projects each one depends on or is used by; element, relationship and view counts appear on hover. The page also has a table view, sorting and workspace totals, and the previous diagram is still available as the Map view. A single-project workspace gets the same look for its views, with diagram previews. Press `⌘K` or `/` to search elements and views across the whole workspace, grouped by project (`@name` limits the search to one project, `kind:` and `#tag` work as in the diagram search). Cards flag views whose manual layout has drifted. In dev mode, clicking a project's folder opens its config in your editor, and "go to source" opens the element, relationship or view at its exact position. `likec4:projects` includes each project's `contactPerson`. [#3612](https://github.com/likec4/likec4/pull/3612)

- **Dynamic Views in Diffs**:\
  A diff can introduce a dynamic view, including a sequence diagram. The view stays out of the model until the diff is applied; while the diff is selected, open it from "In this diff" in the sidebar. Apply moves the view into a `views` block. Thanks [@edeak-jsq](https://github.com/edeak-jsq) [#3460](https://github.com/likec4/likec4/pull/3460)

- **More Manual Layout Tools**:\
  Align nodes that have children, distribute selected nodes evenly, and make selected nodes the same width or height. Thanks [@AndersHogqvist](https://github.com/AndersHogqvist) [#3283](https://github.com/likec4/likec4/pull/3283)

- **Notation Position and Labels in Image Exports**:\
  Image exports with `--notation` can place the notation in any corner with `--notation-position` (default `bottom-right`) and choose the labels with `--notation-text`: `short` (default), `full` or `kind`. Notation text is no longer cut off, and the panel has a translucent background. In VS Code, **Copy as PNG** and **Save as PNG** can include the notation too (`likec4.export.notation.enabled`, `.position` and `.text`), and changing a LikeC4 setting no longer restarts the language server, unless it is `likec4.exclude`. Thanks [@gregoreficint](https://github.com/gregoreficint) [#3481](https://github.com/likec4/likec4/pull/3481), [#3584](https://github.com/likec4/likec4/pull/3584)

- **HMR over the Dev Server Port**:\
  `likec4 start` serves HMR over the dev server port unless `--hmr-port`, `HMR_PORT` or `server.hmrPort` is set. In Docker you only need to publish `5173`, and live updates also work behind a reverse proxy or a forwarded port. Thanks [@kindasorrow](https://github.com/kindasorrow) [#3582](https://github.com/likec4/likec4/pull/3582)

- **Draw.io Export Follows Edge Routes**:\
  Each edge gets waypoints along its layouted path (curved, or orthogonal for `routing ortho`) and anchors where the path meets its nodes, so parallel edges and their labels no longer sit on top of each other. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3608](https://github.com/likec4/likec4/pull/3608)

- **Relationship Details**:\
  The relationship counter in the element details follows the Global / Current view toggle, and clicking "N relationships are hidden" switches the diagram to Global. Relationship metadata is shown in the relationship popover on the canvas. Thanks [@amandomv](https://github.com/amandomv) [#3594](https://github.com/likec4/likec4/pull/3594), [@DOKL57](https://github.com/DOKL57) [#3604](https://github.com/likec4/likec4/pull/3604)

- **`likec4` Bundles `@likec4/core`**:\
  `likec4` exposes core under `likec4/core`, `likec4/core/builder`, `likec4/core/compute-view`, `likec4/core/geometry`, `likec4/core/model`, `likec4/core/styles`, `likec4/core/types` and `likec4/core/utils`, and the layout engine as `likec4/layouts`. `likec4/react` and the bundled app share this single copy. If you import both `likec4` and `@likec4/core`, you get two separate copies and `instanceof` checks between them won't work; prefer `likec4/core/*`. [#3574](https://github.com/likec4/likec4/pull/3574)

### 🐞 Bug Fixes

- Fixed references to elements and deployment nodes added with `extend` in a project that includes another one failing to resolve in multi-project workspaces, and completion missing them inside `extend` bodies, `view of` views and deployed instances. Thanks [@amandomv](https://github.com/amandomv) [#3556](https://github.com/likec4/likec4/pull/3556), [#3573](https://github.com/likec4/likec4/pull/3573)
- Fixed `likec4 export json` writing a workspace with a single named project twice, closes [#3572](https://github.com/likec4/likec4/issues/3572). Thanks [@amandomv](https://github.com/amandomv) [#3575](https://github.com/likec4/likec4/pull/3575)
- Fixed hex colors made of digits only and starting with zero (like `#000000`) being rejected in custom colors and tag colors. Thanks [@krish-goradia](https://github.com/krish-goradia) [#3578](https://github.com/likec4/likec4/pull/3578)
- Fixed the formatter flipping `link: url` to `link : url` (and back) on every run, also for metadata entries. Thanks [@shubham-bodiwal](https://github.com/shubham-bodiwal) [#3595](https://github.com/likec4/likec4/pull/3595)
- Fixed arrowheads of edges with `ortho` routing all pointing right in Safari. Thanks [@bardrop](https://github.com/bardrop) [#3581](https://github.com/likec4/likec4/pull/3581)
- Fixed long words without spaces (file paths, URLs) being cut off in the element details card, closes [#3198](https://github.com/likec4/likec4/issues/3198). Thanks [@mennafathy2](https://github.com/mennafathy2) [#3611](https://github.com/likec4/likec4/pull/3611)
- Fixed the description panel of exported images (`--description`) cutting off descriptions with lists or several paragraphs. Thanks [@gregoreficint](https://github.com/gregoreficint) [#3601](https://github.com/likec4/likec4/pull/3601)
- Fixed `toDSL()` and `writeDSL()` not escaping backslashes, so values such as `C:\tools\` corrupted the output. Thanks [@D0ktay](https://github.com/D0ktay) [#3564](https://github.com/likec4/likec4/pull/3564)
- Fixed quotes and backslashes in `where metadata.<key> is "..."` values not being escaped in generated LikeC4 sources. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3603](https://github.com/likec4/likec4/pull/3603)
- Fixed Mermaid export producing an unparsable diagram when a relationship label or a parent element title contains a backtick. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3548](https://github.com/likec4/likec4/pull/3548)
- Fixed D2 export merging elements whose ids differ only by case or normalize to the same name. Thanks [@vanshbarfiwala-lgtm](https://github.com/vanshbarfiwala-lgtm) [#3588](https://github.com/likec4/likec4/pull/3588)
- Fixed Draw.io export and import mangling `<`, `>` and `&` in relationship labels and titles. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3598](https://github.com/likec4/likec4/pull/3598)
- Fixed PlantUML export breaking with a syntax error when the view title has a line break. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3599](https://github.com/likec4/likec4/pull/3599)
- Fixed Markdown export mangling project and view titles with Markdown characters or line breaks; `escapeInlineMarkdown` is now exported from `@likec4/core/utils`. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3609](https://github.com/likec4/likec4/pull/3609)
- `isOrthoSpline` is now a type guard that rejects input that is not a Graphviz spline of `1 + 3n` points, and `splineToPolyline` throws on such input. Thanks [@bardrop](https://github.com/bardrop) [#3586](https://github.com/likec4/likec4/pull/3586)


## [1.61.0](https://github.com/likec4/likec4/compare/v1.60.0...v1.61.0) (2026-11-14)

### 🚀 Features

- **Model Diffs**:\
  New `diff` block describes a named change set of the model: `remove` elements and relationships, `add` new elements and `extend` existing ones. The model stays as is: diffs are validated against it, and views can reference elements that a diff adds. Compare views show a view before and after the diff in one diagram, with added, removed and modified elements and relationships marked; switch between as-is, changes and to-be modes in the playground, `likec4 start` and static builds (Vite plugin users get them from the `likec4:diffs` virtual module). Apply or discard a diff with code actions in the editor, `likec4 diff list` and `likec4 diff apply|discard [--dry-run]`. Overlapping diffs are reported on both diffs and never resolved automatically (`--accept-overlaps`). See [discussion #1192](https://github.com/likec4/likec4/discussions/1192). Thanks [@edeak-jsq](https://github.com/edeak-jsq) [#3366](https://github.com/likec4/likec4/pull/3366), [#3458](https://github.com/likec4/likec4/pull/3458)

- **Safe Delete**:\
  Remove an element and everything that references it in one edit, with a dry run that reports relationships, deployed instances, affected views and orphans. Available as a code action in the editor, as `likec4 safe-delete [--dry-run]`, and through the MCP tools `removal-impact` and `list-diffs`. Thanks [@edeak-jsq](https://github.com/edeak-jsq) [#3366](https://github.com/likec4/likec4/pull/3366)

- **Links to Elements and Views in Markdown**:\
  Link to elements and views from Markdown values with `[[cloud.api]]`, `[[cloud.api|label]]` and `[[view:index]]`. In the editor, typing `[[` suggests elements and views, links are highlighted, broken links get a warning, and go to definition jumps to the target. In diagrams, links are shown as pills with the title and an icon, with a preview card on hover; a click opens the element details or the view. PlantUML, Draw.io and Markdown exports and MCP tool results show the title instead of the raw `[[…]]`. Implements [#2804](https://github.com/likec4/likec4/issues/2804). [#3491](https://github.com/likec4/likec4/pull/3491), [#3492](https://github.com/likec4/likec4/pull/3492), [#3497](https://github.com/likec4/likec4/pull/3497)

- **`descriptionFile`**:\
  Reference a markdown file as the description of an element, a relationship or a view. The path is resolved relative to the `.c4` file that uses it and must stay inside the workspace. Thanks [@paoValle](https://github.com/paoValle) [#3317](https://github.com/likec4/likec4/pull/3317)

- **Reworked Element Details**:\
  The details card puts the description first: technology, links and metadata move to a sidebar that can be resized or hidden, and element kind and tags move to the footer. The card remembers its size and stays inside the window when dragged. The header shows the element id: click any part of it to copy the path. Metadata shows every value at once, and a click on a key or a value finds other elements with the same metadata (search supports `meta:key` and `meta:key=value`). [#3489](https://github.com/likec4/likec4/pull/3489)

- **Deployment Node and Instance Details**:\
  Details popups for deployment nodes and deployed instances show descriptions, links, metadata, views and the deployment structure. Instance details respect overrides, show inherited metadata of the logical element and give access to its details. Implements [#2373](https://github.com/likec4/likec4/issues/2373). Thanks [@AndersHogqvist](https://github.com/AndersHogqvist) [#3362](https://github.com/likec4/likec4/pull/3362)

- **Groups in Deployment Views**:\
  Styled and nested `group` boundaries around deployment nodes and instances in deployment views. Thanks [@AndersHogqvist](https://github.com/AndersHogqvist) [#3354](https://github.com/likec4/likec4/pull/3354)

- **Google Material Symbols**:\
  Use Google Material Symbols as icons through the `md:` prefix. Thanks [@AndersHogqvist](https://github.com/AndersHogqvist) [#3389](https://github.com/likec4/likec4/pull/3389)

- **Labels Measured with the Diagram Font**:\
  Relationship labels and elements are measured with the diagram font during layout, so the space reserved for a label matches the rendered label: labels no longer overlap or leave extra gaps, and long labels wrap by width into balanced lines. An element keeps the width of its size and grows in height only when its content does not fit. In the relationships browser and relationship details, labels are laid out together with elements. [#3494](https://github.com/likec4/likec4/pull/3494)

- **Fuzzy Search**:\
  The Search dialog uses fuzzy search for elements and views: a word can have a typo ("chekout" finds "checkout"). Views show their folder path in the search dialog and the "Select view" picker, and folder names match too. The project selectors get a search field and scroll, so workspaces with dozens of projects stay usable. The MCP `search-element` tool is fuzzy and ranked by relevance, returns each result's `description`, and combines words with `kind:`, `shape:`, `meta:` and `#tag` conditions. Thanks [@AbdelrhmanAiiob](https://github.com/AbdelrhmanAiiob) [#3476](https://github.com/likec4/likec4/pull/3476), [@SwastikTripathi](https://github.com/SwastikTripathi) [#3477](https://github.com/likec4/likec4/pull/3477), [@parisni](https://github.com/parisni) [#3468](https://github.com/likec4/likec4/pull/3468), [@parse](https://github.com/parse) [#3303](https://github.com/likec4/likec4/pull/3303)

- **Copy and Save as PNG in VS Code**:\
  Copy the current diagram preview as a PNG from the preview context menu, or save a view as PNG from the CodeLens and the command palette. Both use the `likec4` package installed in the project (the new `likec4.cli.path` setting points to a specific CLI). [#3544](https://github.com/likec4/likec4/pull/3544), [#3546](https://github.com/likec4/likec4/pull/3546), [#3559](https://github.com/likec4/likec4/pull/3559)

- **TypeScript and JavaScript Project Configs are Stable**:\
  `likec4.config.ts` (and `.mts`, `.cts`, `.mjs`, `.cjs`, `.js`) are no longer experimental. They are loaded with [jiti](https://github.com/unjs/jiti) instead of esbuild: no temporary `*.bundled_*.mjs` files next to your config, a faster and smaller VS Code extension, and `esbuild` is no longer installed with `likec4`, `@likec4/lsp` and `@likec4/mcp`. If you use `@likec4/config` or `@likec4/language-server` directly, install `jiti` instead of `bundle-require` and `esbuild` to load non-JSON configs. [#3496](https://github.com/likec4/likec4/pull/3496)

- **`likec4 validate --max-warnings`**:\
  `likec4 validate` prints warnings and accepts `--max-warnings <n>`, so CI can fail on any warning with `--max-warnings 0`. Without the flag, warnings do not change the exit code. `LikeC4` adds `getWarnings()`. [#3493](https://github.com/likec4/likec4/pull/3493)

- **App Config and UI Customization (experimental)**:\
  Keep the options of the CLI in `likec4.app.config.ts` (with `defineAppConfig` from `likec4/config`) instead of repeating flags; `likec4 start`, `build`, `preview`, `export png/jpg`, `gen react` and `gen webcomponent` read it, and flags still win over the file. Override or wrap UI components (`LikeC4Diagram`, `ElementShape`, logos, …) with `defineCustomComponents` from `likec4/react`, passed with `--customization <file>` or the `customization` option of the Vite plugin. In the Vite plugin, `title`, `theme`, `useHashHistory` and `webcomponentPrefix` are now top-level options, and `appConfig` is deprecated. [#3522](https://github.com/likec4/likec4/pull/3522)

- **Mermaid Export Keeps Colors and Line Styles**:\
  `likec4 gen mermaid` keeps element colors and relationship line colors and patterns. Previously every node used Mermaid's default style and every edge was dotted. Thanks [@bim-ba](https://github.com/bim-ba) [#3485](https://github.com/likec4/likec4/pull/3485)

- **Relationship Tags in the Relationship Popover**:\
  Relationship tags are shown next to technology and description. Thanks [@amandomv](https://github.com/amandomv) [#3555](https://github.com/likec4/likec4/pull/3555)

- **Language Server Watches Files Itself**:\
  The language server watches project configs, manual layout snapshots and description files, so any LSP client gets these updates, not only VS Code. Model updates while editing are faster: parsed and computed models are cached and rebuilt only for affected projects. [#3382](https://github.com/likec4/likec4/pull/3382)

- **API Changes**:\
  `diagrams()` is deprecated, use `layoutedModel()` instead: `model.view(id).$layouted` returns the view with manual layout applied. `DiagramApi` gets `startCompare()` and `endCompare()`, replacing `toggleFeature('CompareWithLatest')`. Syntax tree types are exported as `ast` (type-only) from `likec4` and `@likec4/language-server`. `locate` honours `property` for elements and deployment nodes. Relationship kinds in the model specification are no longer nested under `style`. On multi-project sites, `/view`, `/embed` and `/export` without `/project/:id` are no longer found. Thanks [@parse](https://github.com/parse) [#3479](https://github.com/likec4/likec4/pull/3479), [#3478](https://github.com/likec4/likec4/pull/3478), [#3495](https://github.com/likec4/likec4/pull/3495), [#3503](https://github.com/likec4/likec4/pull/3503), [#3510](https://github.com/likec4/likec4/pull/3510)

### 🐞 Bug Fixes

- Fixed `styles.customCss` having no effect: the listed files are now read and their CSS is applied to diagrams. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3490](https://github.com/likec4/likec4/pull/3490)
- Fixed project config with `styles.customCss` being rejected with `Invalid input at styles.customCss`, closes [#3285](https://github.com/likec4/likec4/issues/3285). Thanks [@luantaraschi](https://github.com/luantaraschi) [#3367](https://github.com/likec4/likec4/pull/3367)
- Fixed `.c4` files saved with a UTF-8 byte order mark (BOM) failing to parse. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3519](https://github.com/likec4/likec4/pull/3519)
- Fixed explicit relationships to parent elements being dropped when descendant relationships point in the opposite direction, closes [#3302](https://github.com/likec4/likec4/issues/3302). Thanks [@AndersHogqvist](https://github.com/AndersHogqvist) [#3375](https://github.com/likec4/likec4/pull/3375)
- Fixed deployment views ignoring `with { ... }` on relation predicates. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3521](https://github.com/likec4/likec4/pull/3521)
- Fixed relationship styling from the current view not being applied in the relationships browser, closes [#1915](https://github.com/likec4/likec4/issues/1915). Thanks [@AndersHogqvist](https://github.com/AndersHogqvist) [#3441](https://github.com/likec4/likec4/pull/3441)
- Fixed elements getting extra width when their markdown description has a list or several paragraphs. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3473](https://github.com/likec4/likec4/pull/3473)
- Fixed navigation thumbnails of dynamic views with `variant sequence` showing a flow layout. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3467](https://github.com/likec4/likec4/pull/3467)
- Fixed sequence-step navigation links back to the previous view disappearing after switching views. Thanks [@hosswald](https://github.com/hosswald) [#3515](https://github.com/likec4/likec4/pull/3515)
- Fixed Graph view element labels being invisible in light mode. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3446](https://github.com/likec4/likec4/pull/3446)
- Fixed the relationship metadata tooltip rendering under the dialog overlay. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3455](https://github.com/likec4/likec4/pull/3455)
- Fixed element details throwing when the navigation target view is absent from a partial model. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3461](https://github.com/likec4/likec4/pull/3461)
- Fixed D2 export for elements named like a D2 keyword (`label`, `icon`, `link`, ...), titles containing `${`, and views with groups. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3549](https://github.com/likec4/likec4/pull/3549)
- Fixed Mermaid and PlantUML exports merging elements whose ids map to the same name (like `order-service` and `order_service`). Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3551](https://github.com/likec4/likec4/pull/3551), [#3550](https://github.com/likec4/likec4/pull/3550)
- Fixed `likec4 validate` failing with "Specify exact project" in a multi-project workspace: it now checks the layout of every project. Thanks [@SwastikTripathi](https://github.com/SwastikTripathi) [#3512](https://github.com/likec4/likec4/pull/3512)
- Fixed changes to a project config (for example, title or styles) not being applied until the project files were edited. [#3496](https://github.com/likec4/likec4/pull/3496)
- Fixed a project that imports elements from another project not picking up changes in the imported project. Elements, views and styles with validation errors are now excluded from the model. [#3382](https://github.com/likec4/likec4/pull/3382)
- Fixed the VS Code preview showing the next view in auto layout after navigating away while comparing layouts. [#3503](https://github.com/likec4/likec4/pull/3503)
- Fixed the MCP view rendering app failing to load its assets when the MCP server runs from the VS Code extension.
- Fixed applying model edits in the browser (VS Code for the Web).
- Fixed Escape closing the details card instead of the search opened on top of it.
- Updated the container image to Debian 13, closes [#3426](https://github.com/likec4/likec4/issues/3426). Thanks [@AndersHogqvist](https://github.com/AndersHogqvist) [#3440](https://github.com/likec4/likec4/pull/3440)


## [1.60.0](https://github.com/likec4/likec4/compare/v1.59.4...v1.60.0) (2026-10-15)

### 🚀 Features

- **Orthogonal Edge Routing**:\
  Relationships can now be drawn with horizontal and vertical segments. Set `routing ortho` in a view, append `ortho` to `autoLayout`, or set `styles.defaults.view.routing` in the project configuration (default remains `spline`). Edge labels are placed beside long straight segments, shared segments of edited edges are separated into tracks, and routing can be switched from the diagram editor's layout panel. Changing routing preserves saved node positions and control points. Thanks [@alexhelkar](https://github.com/alexhelkar) [#3278](https://github.com/likec4/likec4/pull/3278)

  ![Orthogonal Edge Routing](https://raw.githubusercontent.com/alexhelkar/likec4/5c50ed9fc0b9ef4da7c9cf513fb71f017b993fa1/backend-ortho.png)

- **Fixed Element Sizing**:\
  New `sizing` style property for elements. With `sizing fixed`, all elements of the same `size` are drawn with exactly the same width and height; long titles and icons shrink to fit. The default `sizing auto` keeps the current behavior. Thanks [@AndersHogqvist](https://github.com/AndersHogqvist) [#3289](https://github.com/likec4/likec4/pull/3289)

- **Graph Display Variant**:\
  New "Graph" variant for element views, alongside "Diagram". Elements are rendered as compact circles with straight relationship lines, draggable and animated with a physics-based simulation. Switch with the new toggle in the navigation panel. Thanks [@m-arrieta-r](https://github.com/m-arrieta-r) [#3223](https://github.com/likec4/likec4/pull/3223)

- **`navigateTo` in Deployment Views**:\
  Support `include ... with { navigateTo ... }` in deployment views, so deployment nodes and instances can link to subsystem views. Thanks [@AndersHogqvist](https://github.com/AndersHogqvist) [#3305](https://github.com/likec4/likec4/pull/3305)

- **New `agent` Element Shape**: [#3310](https://github.com/likec4/likec4/pull/3310)
  
  See the [agent shape illustration and implementation in PR #3310](https://github.com/likec4/likec4/pull/3310).

- **DSL Generator Emits Views**:\
  The LikeC4 DSL generator now emits `views`, including dynamic views with `loop`, `opt`, `par` and `break` blocks, step titles and descriptions. `printOperation` is renamed to `print`. [#3363](https://github.com/likec4/likec4/pull/3363)

- **Docs Brazilian Portuguese translation**: [#3178](https://github.com/likec4/likec4/issues/3178)\
  Send your kudos to [@rodri-oliveira-dev](https://github.com/rodri-oliveira-dev) 



### 🐞 Bug Fixes

- Fixed `with` overrides not being applied to relationships matched by a `where metadata.*` condition, closes [#3301](https://github.com/likec4/likec4/issues/3301). Thanks [@andrewwbuilds](https://github.com/andrewwbuilds) [#3342](https://github.com/likec4/likec4/pull/3342)
- Fixed `Element @project not found` error for relationships between imported top-level elements from the same project. Thanks [@luantaraschi](https://github.com/luantaraschi) [#3300](https://github.com/likec4/likec4/pull/3300)
- Fixed `rank` constraints having no effect when changed in an existing view, closes [#3211](https://github.com/likec4/likec4/issues/3211). Thanks [@kindasorrow](https://github.com/kindasorrow) [#3356](https://github.com/likec4/likec4/pull/3356)
- Fixed the caret jumping to the end of the search input (Ctrl+K), closes [#3298](https://github.com/likec4/likec4/issues/3298). Thanks [@andrewwbuilds](https://github.com/andrewwbuilds) [#3344](https://github.com/likec4/likec4/pull/3344)
- Fixed long metadata values in the element details dialog not being truncated, closes [#3279](https://github.com/likec4/likec4/issues/3279). Thanks [@cry999](https://github.com/cry999) [#3295](https://github.com/likec4/likec4/pull/3295)
- Fixed tooltips in the element details dialog rendering behind the backdrop, closes [#3256](https://github.com/likec4/likec4/issues/3256). Thanks [@cry999](https://github.com/cry999) [#3280](https://github.com/likec4/likec4/pull/3280)

## [1.59.4](https://github.com/likec4/likec4/compare/v1.59.3...v1.59.4) (2026-09-21)

### 🚀 Features

- **Redesigned Sequence Walkthrough Outline**:\
  The current step is lifted onto its own card with a larger label, the participants it connects, and its notes rendered inline. Nested fragments now read as depth — the `loop` / `par` / `alt` / `try` you are standing inside is framed and tinted in the colour the canvas draws that frame with, while levels above and below step back. The outline animates between steps, and breadcrumb segments are clickable, so you can jump back to the first step of an enclosing fragment in one click. Motion is skipped under reduced motion and while panning.

- **Zoom and Viewport Control for Embedded Diagrams**:\
  New `minZoom` and `maxZoom` props control the zoom range of embedded diagrams, and the view renders on the first paint instead of starting from an empty canvas. Embedded diagrams can also start centered at a caller-defined zoom, and `render-view` callers can set the initial canvas size hint and viewport behavior. [#3249](https://github.com/likec4/likec4/pull/3249)

- **Better Write-back of UI Edits**:\
  Edits made from the UI are written back to the source more faithfully — element style rules are inserted inside the view body with correct indentation and existing properties are updated in place instead of drifting, renaming a view no longer repeats the folder path it already lives in, and view tags are written as a complete set (clearing the last tag removes the tags line; `ViewChange.ChangeProperty` now takes `tags` instead of `tag: { add, remove }`). Fixes [#3265](https://github.com/likec4/likec4/issues/3265)

- **Configurable Relationship-browser Scope**:\
  Configure the default relationship-browser scope, and share links that preserve the selected scope. Thanks [@ckeller42](https://github.com/ckeller42), [#3218](https://github.com/likec4/likec4/pull/3218)

- **Richer MCP App Diagrams**:\
  `render-view` renders workspace-local SVG icons and opens element and relationship details in interactive diagrams, opens fullscreen where the MCP App host supports it, and returns smaller payloads by including only the model data the selected view needs (set `fullModel: true` for the complete model). Tool input and output schemas are advertised as JSON Schema 2020-12. Thanks [@ckeller42](https://github.com/ckeller42), [#3246](https://github.com/likec4/likec4/pull/3246), [#3253](https://github.com/likec4/likec4/pull/3253), [#3240](https://github.com/likec4/likec4/pull/3240)

- **`batch-read-elements` Returns Links and Source Locations**:\
  `batch-read-elements` now returns `links` and `sourceLocation` for each element, matching `read-element`, so reading those for many elements no longer needs one call per element. Thanks [@parse](https://github.com/parse), [#3226](https://github.com/likec4/likec4/pull/3226)

- **Bidirectional Deployment Relationships**:\
  Deployment relationships support the `<->` and `-[kind]<->` syntax introduced in v1.59.3. Thanks [@AndersHogqvist](https://github.com/AndersHogqvist), [#3227](https://github.com/likec4/likec4/pull/3227)

- **Hide Title and Technology in Views**:\
  Element and relationship `title` / `technology` can be hidden in views by setting an empty string in `with { ... }`. Thanks [@chiliec](https://github.com/chiliec), [#3267](https://github.com/likec4/likec4/pull/3267)

- **Respect Editor Workspace Exclusions**:\
  Project and model discovery honors editor workspace exclusions before traversing folders, avoiding unnecessary scans of excluded generated files and runtime storage. Thanks [@MandarinOptimizer](https://github.com/MandarinOptimizer), [#3228](https://github.com/likec4/likec4/pull/3228)

### 🐞 Bug Fixes

- Lowered the minimum required VS Code version back to 1.100, so the extension installs on Antigravity IDE.

- Fixed Bootstrap icons in the VS Code preview — they are loaded through the extension host instead of the CDN, and inline style attributes are allowed in the webview CSP so configured icon colors apply. Thanks [@ckeller42](https://github.com/ckeller42), [#3220](https://github.com/likec4/likec4/pull/3220)

- Fixed visual style edits leaking out of the selected view when it has no style rules, including dynamic views and empty views that extend another view. This prevents duplicate shared styles and unintended changes to other views. Thanks [@cry999](https://github.com/cry999), [#3268](https://github.com/likec4/likec4/pull/3268)

- Fixed Mermaid export producing invalid output for views with a `group`. The subgraph id no longer starts with `@`, which Mermaid reserves for the `node@{ ... }` shape syntax, and grouped elements keep their own ids. Thanks [@humb1t](https://github.com/humb1t), [#3244](https://github.com/likec4/likec4/pull/3244)

- Fixed dynamic view steps ignoring the relationship kind's default `title` from the specification, consistent with `technology`. Thanks [@chiliec](https://github.com/chiliec), [#3266](https://github.com/likec4/likec4/pull/3266)

- Fixed a dynamic view's configured variant being ignored when the URL does not explicitly select one. Thanks [@cry999](https://github.com/cry999), [#3238](https://github.com/likec4/likec4/pull/3238)

- Fixed `preview-view` for projects with non-default IDs. Thanks [@ckeller42](https://github.com/ckeller42), [#3232](https://github.com/likec4/likec4/pull/3232)

- Fixed the `render-view` `fitView` option hiding navigation controls. Thanks [@ckeller42](https://github.com/ckeller42), [#3252](https://github.com/likec4/likec4/pull/3252)

- Fixed elements reporting tags that are missing from the specification, which could happen for imported elements. `LikeC4Model.tagsFromSpecification` returns all declared tags.

## [1.59.3](https://github.com/likec4/likec4/compare/v1.59.2...v1.59.3) (2026-09-02)

### 🚀 Features

- **MCP Apps: `render-view` and `preview-view`**:\
  `render-view` renders a LikeC4 view as an interactive diagram (pan/zoom/fit) inline in MCP hosts that support MCP Apps, alongside the existing text-only `read-view`. `preview-view` renders a preview of a view defined by DSL text within the context of an existing project's real elements, without saving to disk — so view definitions can be experimented with before adding them to the project. Thanks [@kgeilmann](https://github.com/kgeilmann), [#3174](https://github.com/likec4/likec4/pull/3174)

- **Markdown Export**:\
  New `generateMarkdown` generator and `likec4 export markdown [path]` command render a project's views as a single GitHub-flavored Markdown document, with embedded Mermaid diagrams. Writes one `README.md` per project into that project's own folder, or use `--project` to restrict to one — so the rendered architecture is browsable directly on GitHub, with no server and no manual diagram assembly. Thanks [@StefanStuehrmann](https://github.com/StefanStuehrmann), [#3160](https://github.com/likec4/likec4/pull/3160)

- **Bidirectional Relationships**:\
  Model relationships can use the documented `<->` and `-[kind]<->` syntax. Bidirectional semantics are preserved through styling and relationship extensions, and such relationships can be included or excluded from either endpoint in view relationship expressions. Thanks [@ckeller42](https://github.com/ckeller42), [#2949](https://github.com/likec4/likec4/pull/2949), fixes [#2927](https://github.com/likec4/likec4/issues/2927)

- **Global Predicates in View Groups**:\
  Global predicate groups can be referenced inside view groups, so a reusable set of predicates can be scoped into a named group. Thanks [@farhan523](https://github.com/farhan523), [#3147](https://github.com/likec4/likec4/pull/3147)

- **View Order Metadata**:\
  Optional view order metadata for sorting sibling views in navigation. Thanks [@merlincat11](https://github.com/merlincat11), [#3150](https://github.com/likec4/likec4/pull/3150)

- **Configurable Webapp Export Formats**:\
  Generated webapps can limit the available export formats from project config. Omitting `webapp.exportFormats` keeps all current formats enabled; an empty list hides webapp exports. Thanks [@ckeller42](https://github.com/ckeller42), [#3078](https://github.com/likec4/likec4/pull/3078)

- **Project-scoped Web Components**:\
  Define project-scoped LikeC4 web components directly from the Vite plugin with `likec4:webcomponents/<project-id>`. Thanks [@JJordan0C](https://github.com/JJordan0C), [#3161](https://github.com/likec4/likec4/pull/3161)

- **Escaping `/` in Titles**:\
  Escape a forward slash in a title with `\/` so it doesn't create a view folder. This also applies to element titles, so `implicitViews` no longer split an auto-generated view into an unwanted subfolder when the element's title contains a slash. Thanks [@AndersHogqvist](https://github.com/AndersHogqvist), [#3215](https://github.com/likec4/likec4/pull/3215)

- **Syntax Highlighting in Markdown Blocks**:\
  Language-tagged Markdown code blocks and combined `diff-<language>` blocks are syntax highlighted in diagram descriptions and notes. Thanks [@ekisu](https://github.com/ekisu), [#3196](https://github.com/likec4/likec4/pull/3196)

- **Manual Layout Editor**:\
  Manual layouts can be saved and reset for implicit element views, and the built-in manual-layout comparison state and actions are exposed to custom viewers. Embedded editors can skip waiting for a refreshed view after applying a change locally. Thanks [@Phrogz](https://github.com/Phrogz), [#3188](https://github.com/likec4/likec4/pull/3188), [#3190](https://github.com/likec4/likec4/pull/3190), [#3166](https://github.com/likec4/likec4/pull/3166)

### 🐞 Bug Fixes

- Fixed `--theme light` and `--theme dark` export flags not applying the requested theme in PNG and JPEG diagram exports. Thanks [@Abhirup0](https://github.com/Abhirup0), [#3193](https://github.com/likec4/likec4/pull/3193)

- Fixed crash when clicking another step during a walkthrough in a `diagram`-variant dynamic view. Thanks [@wataryooou](https://github.com/wataryooou), [#3200](https://github.com/likec4/likec4/pull/3200), fixes [#3201](https://github.com/likec4/likec4/issues/3201)

- Fixed `likec4 mcp` ignoring the `LIKEC4_WORKSPACE` environment variable. The command overrode the shared `path` default, so the workspace always fell back to the current directory and the server silently served an empty model. Thanks [@tnucera](https://github.com/tnucera), [#3204](https://github.com/likec4/likec4/pull/3204)

- Fixed generated output using CRLF line endings on Windows. Markdown, Mermaid, D2, PlantUML and LikeC4 DSL exports now always emit LF, so generated files are byte-identical across platforms. [#3210](https://github.com/likec4/likec4/pull/3210)

- Fixed `likec4 validate --file` reporting `filteredFiles: 0` for clean files. Every file matched by the filter is now counted, including files with no diagnostics. Thanks [@luantaraschi](https://github.com/luantaraschi), [#3182](https://github.com/likec4/likec4/pull/3182)

- Fixed keyword completions inserting the keyword twice (e.g. `modelmodel`) in editors other than VS Code. Thanks [@farhan523](https://github.com/farhan523), [#3146](https://github.com/likec4/likec4/pull/3146)

- Fixed outline entries merging an element's kind into its name, such as `modelmodel`. The kind now renders in parentheses. Thanks [@bounce12340](https://github.com/bounce12340), [#3151](https://github.com/likec4/likec4/pull/3151), fixes [#3091](https://github.com/likec4/likec4/issues/3091)

- Fixed Bootstrap icons in the VS Code preview so `iconColor` colors them correctly. Thanks [@ckeller42](https://github.com/ckeller42), [#3144](https://github.com/likec4/likec4/pull/3144)

- Preserve original colors for non-Bootstrap diagram icons, including bundled brand, cloud provider, and image-based icons. Thanks [@ckeller42](https://github.com/ckeller42), [#3154](https://github.com/likec4/likec4/pull/3154), fixes [#3153](https://github.com/likec4/likec4/issues/3153)

- Render custom SVG icons reliably in relationship views, and allow local SVG icons that use `currentColor` to follow `iconColor`. Thanks [@ckeller42](https://github.com/ckeller42), [#3155](https://github.com/likec4/likec4/pull/3155)

- Avoid overlapping-area warnings when multiple projects intentionally include the same shared folder. Nested or partially overlapping include paths still warn because those can make file ownership ambiguous. Thanks [@ckeller42](https://github.com/ckeller42), [#3156](https://github.com/likec4/likec4/pull/3156), fixes [#2973](https://github.com/likec4/likec4/issues/2973)

- Preserve imported project prefixes for scoped `view of` element views. Thanks [@ckeller42](https://github.com/ckeller42), [#3143](https://github.com/likec4/likec4/pull/3143)

- Keep automatically routed relationships automatic when moving connected nodes in the layout editor. Thanks [@Phrogz](https://github.com/Phrogz), [#3187](https://github.com/likec4/likec4/pull/3187), fixes [#3184](https://github.com/likec4/likec4/issues/3184)

- Restore node dragging and selection when the editor finishes synchronizing a layout change. Thanks [@Phrogz](https://github.com/Phrogz), [#3164](https://github.com/likec4/likec4/pull/3164)

- Hide the manual layout tools tooltip while its popover is open. Thanks [@Phrogz](https://github.com/Phrogz), [#3176](https://github.com/likec4/likec4/pull/3176)

## [1.59.2](https://github.com/likec4/likec4/compare/v1.59.1...v1.59.2) (2026-07-22)

### 🐞 Bug Fixes

- Fixed dynamic views that reference imported elements from another project. Thanks [@ckeller42](https://github.com/ckeller42), [#3135](https://github.com/likec4/likec4/pull/3135), fixes [#2989](https://github.com/likec4/likec4/issues/2989)

- Allow dynamic view flow keywords such as `alt` to be used as metadata keys again. Thanks [@ckeller42](https://github.com/ckeller42), [#3114](https://github.com/likec4/likec4/pull/3114), fixes [#3110](https://github.com/likec4/likec4/issues/3110)

- Fixed `npx` installs of the MCP server by publishing its runtime dependencies. Thanks [@ckeller42](https://github.com/ckeller42), [#3113](https://github.com/likec4/likec4/pull/3113)

## [1.59.1](https://github.com/likec4/likec4/compare/v1.59.0...v1.59.1) (2026-07-20)

### 🐞 Bug Fixes

- Project `exclude` patterns now match Windows drive-letter URI paths, and workspace startup loads files from configured `include` paths. Thanks [@ckeller42](https://github.com/ckeller42), [#3107](https://github.com/likec4/likec4/pull/3107), fixes [#2546](https://github.com/likec4/likec4/issues/2546)

- Fixed rendering of self-loops in sequence diagrams ([56772b3](https://github.com/likec4/likec4/commit/56772b3c29e6b2b519a66adc24132efe543b7dd6))

- Fixed code completion in dynamic views ([224b586](https://github.com/likec4/likec4/commit/224b586c85a8a7987966e79855d833dc611bfc9c))

## [1.59.0](https://github.com/likec4/likec4/compare/v1.58.0...v1.59.0) (2026-07-19)

### 🚀 Features

- **Flow Control in Dynamic Views** (experimental):\
  Besides `parallel`, steps can now be grouped into flow blocks with an optional title -- `opt`, `loop` and `break` blocks, `alt` with `when` / `else` branches, and `try` / `catch` / `finally`. Sequence diagrams render these as nested frames, actors stay visible when zoomed in, and during a walkthrough a docked Sequence Outline panel shows the flow as a collapsible tree. [#3084](https://github.com/likec4/likec4/pull/3084), resolves [#2745](https://github.com/likec4/likec4/issues/2745), [#2993](https://github.com/likec4/likec4/issues/2993), [#3074](https://github.com/likec4/likec4/issues/3074)

- **Title, Description and Links on Relationship Kinds**:\
  Define `title`, `description` and `link` on relationship kinds in the `specification`, the same way as for element kinds. These properties are inherited by every relationship of that kind and can be overridden per relationship. Thanks [@farhan523](https://github.com/farhan523), [#3053](https://github.com/likec4/likec4/pull/3053), closes [#2260](https://github.com/likec4/likec4/issues/2260)

- **Tags on Relationship Kinds**:\
  Define tags on relationship kinds in the `specification`. Tags are inherited by every relationship of that kind (merged with the relationship's own tags), so they can be used in view predicates like `where tag is #tcp`. Thanks [@farhan523](https://github.com/farhan523), [#3083](https://github.com/likec4/likec4/pull/3083), closes [#2533](https://github.com/likec4/likec4/issues/2533)

- **Programmatic Enrichment and DSL Writeback**:\
  New SDK APIs to seed a `Builder` from a loaded workspace and write it back to `.c4` DSL: `Builder.fromParsed(data, mode?)`, `LikeC4.parsedModel()`, `LikeC4.toBuilder()`, `LikeC4.toTypedBuilder()`, `LikeC4.toDSL()`, and the Node-only `writeDSL()` helper. The DSL round-trip is intentionally lossy -- comments, source positions and original formatting are not preserved. [#2984](https://github.com/likec4/likec4/pull/2984), resolves [#2833](https://github.com/likec4/likec4/issues/2833)

- **Diagram Accessibility Improvements**:\
  Diagrams now expose node and relationship text to assistive technologies and allow focused nodes and relationships to be activated from the keyboard. Added keyboard zoom shortcuts for focused diagrams and made zoomable diagrams keyboard-focusable. Thanks [@ckeller42](https://github.com/ckeller42), [#2990](https://github.com/likec4/likec4/pull/2990), [#3056](https://github.com/likec4/likec4/pull/3056), fixes [#2988](https://github.com/likec4/likec4/issues/2988), [#2915](https://github.com/likec4/likec4/issues/2915)

- **View Description Tooltip in Navigation Panel**:\
  Hovering a view in the navigation menu now reveals its complete description in a tooltip, so long (truncated) descriptions stay readable. Thanks [@farhan523](https://github.com/farhan523), [#3060](https://github.com/likec4/likec4/pull/3060), closes [#2933](https://github.com/likec4/likec4/issues/2933)

### 🐞 Bug Fixes

- Inherit relationship kind styles in dynamic views. Thanks [@ckeller42](https://github.com/ckeller42), [#3055](https://github.com/likec4/likec4/pull/3055), fixes [#2916](https://github.com/likec4/likec4/issues/2916)

- Fixed `EMFILE: too many open files, watch` crash in `likec4 serve` / `dev` on large repositories -- the file watcher now honors the project's `exclude` patterns. Thanks [@Vinceveve](https://github.com/Vinceveve), [#3058](https://github.com/likec4/likec4/pull/3058)

- Fixed project `exclude` patterns so they also filter matching files loaded through `include.paths`. Thanks [@ckeller42](https://github.com/ckeller42), [#3093](https://github.com/likec4/likec4/pull/3093)

- Keep generated `dot`, `d2`, `mermaid`, and `plantuml` files inside the requested output directory when views come from external include paths. Thanks [@ckeller42](https://github.com/ckeller42), [#3094](https://github.com/likec4/likec4/pull/3094)

- Stop stdio MCP servers when the client closes stdin, so file watchers are cleaned up instead of leaving orphaned processes. Thanks [@ckeller42](https://github.com/ckeller42), [#3097](https://github.com/likec4/likec4/pull/3097)

- Relationships browser: keep the direct parent of leaf elements when flattening hierarchy, so a nested component's owner stays visible. Thanks [@kindasorrow](https://github.com/kindasorrow), [#3099](https://github.com/likec4/likec4/pull/3099)

- Fixed sidebar navigation drawer rendering every view as an empty expandable folder instead of a clickable leaf. Thanks [@kindasorrow](https://github.com/kindasorrow), [#3089](https://github.com/likec4/likec4/pull/3089)

## [1.58.0](https://github.com/likec4/likec4/compare/v1.57.0...v1.58.0) (2026-06-05)

### 🚀 Features

- **Delete Elements/Edges in the Editor**:\
  Select nodes and/or edges in the diagram editor and press delete to remove them from the view. Edges connected to a deleted node are dropped automatically, and the change is added to undo/redo history. Not available for dynamic views.

- **Edit Edge Label Positions**:\
  Select a relationship edge and drag its label to reposition it; the position is saved to the manual layout with undo/redo. A manually placed label moves together with the edge when its curve is reshaped, keeping its offset.

- **Accurate Tag Text Color via APCA Contrast**:\
  Tags with custom hex / rgb colors now get an accurate text color derived from the background via APCA contrast, instead of the previous CSS-filter workaround. Thanks [@farhan523](https://github.com/farhan523), [#2978](https://github.com/likec4/likec4/pull/2978), resolves [#2143](https://github.com/likec4/likec4/issues/2143)

### 🐞 Bug Fixes

- Fixed `export png` / `export jpg` failing in the Docker image with `browserType.launch: Executable doesn't exist`. The bundled Playwright and the installed Chromium browsers are now kept in sync. [#3032](https://github.com/likec4/likec4/pull/3032), fixes [#2961](https://github.com/likec4/likec4/issues/2961)

- Fixed favicon 404 in `likec4 build --output-single-file` by inlining the favicon as a base64 data URI so the single HTML file stays self-contained. Thanks [@MichaelMcCodington](https://github.com/MichaelMcCodington), [#3030](https://github.com/likec4/likec4/pull/3030)

- Fixed deployment relationship filters so source and target metadata predicates use deployed instance metadata. Thanks [@ckeller42](https://github.com/ckeller42), [#2986](https://github.com/likec4/likec4/pull/2986)

- Nested `parallel` blocks in dynamic views now produce a clear validation error (`Nested parallel blocks are not allowed`) instead of a cryptic parser error. Thanks [@farhan523](https://github.com/farhan523), [#2985](https://github.com/likec4/likec4/pull/2985), resolves [#988](https://github.com/likec4/likec4/issues/988)

- Fixed "apply latest" action incorrectly triggering the new AI layout enhancement. [#2995](https://github.com/likec4/likec4/pull/2995)

## [1.57.0](https://github.com/likec4/likec4/compare/v1.56.0...v1.57.0) (2026-05-22)

### 🚀 Features

- **Multiple Relationships in Views**:\
  Support expanding merged relationships into separate edges with the `multiple` flag. Set `multiple true` on a relationship kind in `specification`, or per-view via `with { multiple true }`, to show each relationship as its own edge with its own label instead of merging them into a single `[...]` edge. Thanks [@galuszkak](https://github.com/galuszkak), [#2939](https://github.com/likec4/likec4/pull/2939), resolves [#663](https://github.com/likec4/likec4/issues/663)

- **`includeAncestors` for Deployment Views**:\
  Add `includeAncestors` property to deployment views to include all ancestors of visible nodes. Thanks [@Kiiv](https://github.com/Kiiv), [#2935](https://github.com/likec4/likec4/pull/2935), fixes [#1483](https://github.com/likec4/likec4/issues/1483)

- **`--public` option for `likec4 build` and `likec4 start`**:\
  Specify a directory that Vite serves and copies as-is into the output (Vite's `publicDir`). Files in this directory are preserved in the build output, including when `--output-single-file` is used. Thanks [@farhan523](https://github.com/farhan523), [#2968](https://github.com/likec4/likec4/pull/2968), resolves [#1941](https://github.com/likec4/likec4/issues/1941)

- **`color-scheme` Attribute for Web Component**:\
  Add `color-scheme` attribute to the web component to force light or dark mode. Thanks [@dkapitan](https://github.com/dkapitan), [#2955](https://github.com/likec4/likec4/pull/2955)

- **Experimental: AI-Assisted Semantic Layout**:\
  Add AI layout advisor that analyzes diagram semantics and suggests graphviz layout hints (rank constraints, edge weights, invisible edges) for more readable and visually balanced diagrams. Includes a VSCode chat participant, command, and MCP tool for triggering AI layout enhancement. This feature is experimental and may change in future releases. Documentation is coming later; reach out to us on Discord. [#2878](https://github.com/likec4/likec4/pull/2878)

- **Image Export Options**:\
  Add `--description` and `--notation` options to PNG and JPEG exports to include the view title, Markdown description, and non-overlapping view notation in generated images. Thanks [@ckeller42](https://github.com/ckeller42), [#2950](https://github.com/likec4/likec4/pull/2950)

- **`--hmr-port` option for `likec4 start`**:\
  Specify the HMR WebSocket port via `--hmr-port` or the `HMR_PORT` environment variable. If neither is provided, a free port is auto-discovered in the range 24678–24690. Thanks [@kieronlanning](https://github.com/kieronlanning), [#2947](https://github.com/likec4/likec4/pull/2947)

- **Emacs Setup Documentation**:\
  Expand the Emacs section in the editors docs with a complete setup using `@likec4/lsp` -- covers both [Eglot](https://github.com/joaotavora/eglot) (Emacs 29+) and [lsp-mode](https://emacs-lsp.github.io/lsp-mode/), with a `likec4-mode` definition for `.c4` / `.likec4` files. Thanks [@farhan523](https://github.com/farhan523), [#2972](https://github.com/likec4/likec4/pull/2972), resolves [#2268](https://github.com/likec4/likec4/issues/2268)

- **AspireC4 Community Docs**:\
  Add community docs page for [AspireC4](https://github.com/kjldev/aspirec4) -- a .NET Aspire extension that auto-generates live LikeC4 architecture diagrams from the Aspire resource graph. Thanks [@kieronlanning](https://github.com/kieronlanning), [#2952](https://github.com/likec4/likec4/pull/2952)

### 🐞 Bug Fixes

- Fixed relationship popovers not showing in static embedded views generated with `likec4 build`. Thanks [@ckeller42](https://github.com/ckeller42), [#2969](https://github.com/likec4/likec4/pull/2969), fixes [#2962](https://github.com/likec4/likec4/issues/2962)

- Fixed expanded embedded LikeC4 views rendering with a transparent overlay background. Thanks [@ckeller42](https://github.com/ckeller42), [#2967](https://github.com/likec4/likec4/pull/2967), fixes [#2965](https://github.com/likec4/likec4/issues/2965)

- Fixed formatter to preserve metadata arrays instead of converting them to strings. Thanks [@ckeller42](https://github.com/ckeller42), [#2944](https://github.com/likec4/likec4/pull/2944)

- Allow reserved keywords such as `group` as metadata keys. Thanks [@ckeller42](https://github.com/ckeller42), [#2948](https://github.com/likec4/likec4/pull/2948), fixes [#2932](https://github.com/likec4/likec4/issues/2932)

- Fixed CSS bundling for react/webcomponents when rendered in shadow root.

- Fixed single-project overview page always showing the CLI `--title` value instead of the `title` from `likec4.config.json`. Thanks [@kieronlanning](https://github.com/kieronlanning), [#2952](https://github.com/likec4/likec4/pull/2952)

- Fixed validation of `browser` property in webcomponent (now accepts string values `"true"`/`"false"`/`"yes"`/`"no"`), closes [#2936](https://github.com/likec4/likec4/issues/2936)

- Fixed overlay animations (relationships browser, element details, search) glitching on open/close. [#2976](https://github.com/likec4/likec4/pull/2976)

- Upgraded `pnpm` to 11

## [1.56.0](https://github.com/likec4/likec4/compare/v1.55.1...v1.56.0) (2026-04-28)

### 🚀 Features

- **Improved Color Palette**:\
  Element rendering now uses a more accurate color palette that better matches the color specified by the user. Thanks [@Kiiv](https://github.com/Kiiv), [#2912](https://github.com/likec4/likec4/pull/2912), closes [#2101](https://github.com/likec4/likec4/issues/2101)

- **On-demand Icon Loading from CDN**:\
  Icons are now loaded on demand from CDN instead of bundling all icon components, significantly reducing bundle size. Icons are resolved from local cache, then `@likec4/icons` package, then fetched from `icons.like-c4.dev`. [#2906](https://github.com/likec4/likec4/pull/2906)

- **Extracted `@likec4/spa` Package**:\
  Web app extracted into a separate `@likec4/spa` package, decoupling it from the CLI for better modularity, faster builds and smaller bundles. [#2689](https://github.com/likec4/likec4/issues/2689)

- **Apply View Changes from dev server**:\
  Support applying view changes in vite-plugin/CLI (previously was possible only in IDE). [#2904](https://github.com/likec4/likec4/pull/2904)

### 🐞 Bug Fixes

- Fixed greedy output panel that stole focus from the editor on errors in VSCode extension

- Fixed left-click on external links in VSCode extension diagram preview -- links in element details now open in the default browser on left-click. Thanks [@ckeller42](https://github.com/ckeller42), [#2908](https://github.com/likec4/likec4/pull/2908)

- Improved edge label readability and fixed color token references. [#2918](https://github.com/likec4/likec4/pull/2918)

- Updated Mantine to 9.1.0 -- the `light` variant of Buttons, Alerts, and ActionIcons now uses solid colors instead of transparency. [#2921](https://github.com/likec4/likec4/pull/2921)

## [1.55.1](https://github.com/likec4/likec4/compare/v1.55.0...v1.55.1) (2026-04-15)

### 🚀 Features

- **JPG Export**:\
  Add JPEG export support for architecture diagrams -- new "Export as .jpg" option in the web UI and `likec4 export jpg` CLI command with `--quality` option. JPEG renders with a solid background adapting to the current theme. [#2899](https://github.com/likec4/likec4/pull/2899), closes [#2892](https://github.com/likec4/likec4/issues/2892)

### 🐞 Bug Fixes

- Fixed text overflow in relationship popover and element details card when displaying long names, titles, and technology strings. Thanks [@ckeller42](https://github.com/ckeller42), [#2894](https://github.com/likec4/likec4/pull/2894)

- Fixed search overlay persisting after navigating to a view via Ctrl+K search. Thanks [@ckeller42](https://github.com/ckeller42), [#2875](https://github.com/likec4/likec4/pull/2875)

- Fixed programmatic config (`likec4.config.ts`) not being loaded in VSCode extension and standalone LSP. [#2896](https://github.com/likec4/likec4/pull/2896)

- Allow using reserved keyword `relationship` as an identifier in LikeC4 DSL (e.g. as element kind). [#2897](https://github.com/likec4/likec4/pull/2897)

- Improved edge visibility in dark mode by increasing background stroke opacity. Thanks [@ckeller42](https://github.com/ckeller42), [#2891](https://github.com/likec4/likec4/pull/2891)

## [1.55.0](https://github.com/likec4/likec4/compare/v1.54.0...v1.55.0) (2026-04-13)

### 🚀 Features

- **`--theme` option for `likec4 build`**:\
  Set the default color scheme (light/dark) for the generated static website. Thanks [@ckeller42](https://github.com/ckeller42), [#2874](https://github.com/likec4/likec4/pull/2874)

- **`likec4.exclude` VS Code setting**:\
  Exclude files and folders from LikeC4 processing via glob patterns. [#2861](https://github.com/likec4/likec4/pull/2861)

- **Standalone `@likec4/mcp` package**:\
  MCP server and tools extracted into a dedicated package for reuse in other projects. [#2877](https://github.com/likec4/likec4/pull/2877)

### 🐞 Bug Fixes

- Fixed relationship styles (color, line, head, tail) not inheriting from specification in dynamic views, closes [#2797](https://github.com/likec4/likec4/issues/2797). [#2864](https://github.com/likec4/likec4/pull/2864)

- Fixed custom element `description` and `summary` being overwritten by specification defaults in Builder API, closes [#2795](https://github.com/likec4/likec4/issues/2795). [#2860](https://github.com/likec4/likec4/pull/2860)

- Fixed wildcard predicate evaluation with `where` filter applying only to root/scoped elements instead of all elements, closes [#2837](https://github.com/likec4/likec4/issues/2837). [#2858](https://github.com/likec4/likec4/pull/2858)

- Fixed crash on views with manual layout in dev mode (applyManualLayout invariant). Thanks [@ckeller42](https://github.com/ckeller42), [#2883](https://github.com/likec4/likec4/pull/2883)

- Fixed codegen react and view hooks not applying manual layouts. Thanks [@ckeller42](https://github.com/ckeller42), [#2876](https://github.com/likec4/likec4/pull/2876)

- Fixed external links in VSCode preview opening blank page instead of browser, closes [#2422](https://github.com/likec4/likec4/issues/2422). Thanks [@ckeller42](https://github.com/ckeller42), [#2880](https://github.com/likec4/likec4/pull/2880)

- Allow `data:` URIs in markdown image src. Thanks [@ckeller42](https://github.com/ckeller42), [#2881](https://github.com/likec4/likec4/pull/2881), fixes [#2871](https://github.com/likec4/likec4/issues/2871)

- Improved MCP and agent skill documentation for LeanIX bridge and Draw.io workflows. Thanks [@sraphaz](https://github.com/sraphaz), [#2828](https://github.com/likec4/likec4/pull/2828)

## [1.54.0](https://github.com/likec4/likec4/compare/v1.53.0...v1.54.0) (2026-04-07)

### 🚀 Features

- **Standalone LSP Package**:\
  New `@likec4/lsp` package -- a self-contained, fully-bundled CJS language server with zero runtime dependencies for third-party editor integrations (Neovim, Zed, etc.). Fixes [#2840](https://github.com/likec4/likec4/issues/2840), [#2843](https://github.com/likec4/likec4/pull/2843)

- **`list-icons` CLI Command**:\
  New `likec4 list-icons` command to list all available built-in icons with `--format text|json` and `--group` filter options. [#2832](https://github.com/likec4/likec4/pull/2832)

- **LikeC4 DSL Agent Skill**:\
  AI agents can now write correct LikeC4 code without hallucinating syntax. Install skills via `npx skills add https://likec4.dev/`. Resolves [#2636](https://github.com/likec4/likec4/issues/2636), [#2782](https://github.com/likec4/likec4/pull/2782)

### 🐞 Bug Fixes

- Fixed dynamic view variant setting not being honored when navigating to a dynamic view, closes [#2802](https://github.com/likec4/likec4/issues/2802). Thanks [@kavishkartha05](https://github.com/kavishkartha05), [#2827](https://github.com/likec4/likec4/pull/2827)

- Fixed manual layout alignment tools (Align Left, Right, Center, Top, Middle, Bottom) not working, closes [#2771](https://github.com/likec4/likec4/issues/2771), [#2791](https://github.com/likec4/likec4/pull/2791)

- Fixed LikeC4 generator not emitting element name in DSL output, closes [#2815](https://github.com/likec4/likec4/issues/2815). Thanks [@kavishkartha05](https://github.com/kavishkartha05), [#2825](https://github.com/likec4/likec4/pull/2825)

- Fixed element names starting with underscore followed by digit (e.g. `_1password`) being incorrectly rejected by the parser, closes [#2836](https://github.com/likec4/likec4/issues/2836), [#2845](https://github.com/likec4/likec4/pull/2845)

- Improved navigation from VSCode preview panel to sources by showing editor in a different tab group [#2826](https://github.com/likec4/likec4/pull/2826)

- Validate LeanIX mapping partials before merge; align exports and mapping registry behaviour with specs. Thanks [@sraphaz](https://github.com/sraphaz), [#2829](https://github.com/likec4/likec4/pull/2829)

- Hardened `likec4:icons` virtual module literals for CodeQL; raised floors for transitive dependencies. Thanks [@sraphaz](https://github.com/sraphaz), [#2831](https://github.com/likec4/likec4/pull/2831)

## [1.53.0](https://github.com/likec4/likec4/compare/v1.52.0...v1.53.0) (2026-03-20)

### 🚀 Features

- **Metadata Filtering in View Predicates**:\
  Filter elements and relations by metadata key existence (`where metadata.key`) or value (`where metadata.key = 'value'`). Works with `!=` for negation and supports `source.metadata` / `target.metadata` for relation participants. Thanks [@galuszkak](https://github.com/galuszkak), [#2769](https://github.com/likec4/likec4/pull/2769)

- **LeanIX Bridge Integration**:\
  New `@likec4/leanix-bridge` package for syncing architecture models with LeanIX. Includes identity manifest, inventory snapshots, reconciliation, drift reports, governance checks, and ADR generation. CLI adds `gen leanix-inventory-snapshot`, `gen leanix-reconcile`, and `sync leanix` commands. Draw.io export gains a `--profile leanix` option for bridge-managed metadata round-trip. Thanks [@sraphaz](https://github.com/sraphaz), [#2746](https://github.com/likec4/likec4/pull/2746), [#2768](https://github.com/likec4/likec4/pull/2768)

- **Landing Page Configuration**:\
  New `landingPage` config option to control landing page behavior: `redirect: true` to skip the landing page and go directly to the index view, and `include` / `exclude` selectors to filter which views appear in the landing page grid. Thanks [@purple52](https://github.com/purple52), [#2733](https://github.com/likec4/likec4/pull/2733)

- **Improved `likec4 validate` Command**:\
  Fix exit code (now properly exits with 1 on validation failure), add `--json` flag for structured JSON output, `--file` flag to filter errors to specific files, `--no-layout` flag to skip layout drift checks, and `--project` support for multi-project workspaces. [#2790](https://github.com/likec4/likec4/pull/2790)

### 🐞 Bug Fixes

- Fixed drag behavior for group nodes [#2785](https://github.com/likec4/likec4/pull/2785)

- Fixed scroll in walkthrough notes panel, closes [#2729](https://github.com/likec4/likec4/issues/2729)

- Fixed web extension failing to start language server, closes [#2702](https://github.com/likec4/likec4/issues/2702)

- Restored Markdown syntax highlighting in triple-quoted strings in VSCode [#2785](https://github.com/likec4/likec4/pull/2785)

- Added configurable Node.js path for language server runtime in VSCode [#2773](https://github.com/likec4/likec4/pull/2773)

- Draw.io: improved person shape inference on re-import for round-trip fidelity. Thanks [@sraphaz](https://github.com/sraphaz), [#2685](https://github.com/likec4/likec4/pull/2685)

## [1.52.0](https://github.com/likec4/likec4/compare/v1.51.0...v1.52.0) (2026-03-09)

### 🚀 Features

- **`likec4 format` CLI Command**:\
  New `likec4 format` (alias `fmt`) command for formatting `.c4` source files. Supports `--check` mode for CI, `--project` and `--files` filtering. Thanks [@m9810223](https://github.com/m9810223), [#2667](https://github.com/likec4/likec4/pull/2667)

- **Overview Page Search, Navigation & Theme Toggle**:\
  Added search bar (also accessible via Cmd+K), sidebar navigation drawer with file/folder/list grouping, and dark/light theme toggle to the overview page. Fixes [#1679](https://github.com/likec4/likec4/issues/1679). Thanks [@ckeller42](https://github.com/ckeller42), [#2665](https://github.com/likec4/likec4/pull/2665)

- **Disable Implicit Views by Default**:\
  Auto-generated scoped views for elements without explicit views are no longer created unless `"implicitViews": true` is set in the project config. To restore the previous behavior, add `"implicitViews": true` to your `likec4.json` configuration. [#2705](https://github.com/likec4/likec4/pull/2705)

- **Draw.io Person Shape Round-Trip**:\
  Draw.io export now correctly renders elements with `shape person` as person/actor shapes instead of ellipses. Re-import also infers the person shape for round-trip fidelity. Thanks [@sraphaz](https://github.com/sraphaz), [#2685](https://github.com/likec4/likec4/pull/2685), fixes [#2679](https://github.com/likec4/likec4/issues/2679)

- **Improved Zoom Performance**:\
  Significant performance improvement with zooming and panning diagrams, thanks to the xyflow update. [#2694](https://github.com/likec4/likec4/pull/2694)

### 🐞 Bug Fixes

- Added `--output` alias to all `likec4 gen` subcommands for consistency with `build` and `export` commands, fixes [#2706](https://github.com/likec4/likec4/issues/2706)

- Removed deprecated ManualLayoutV1 and related migration command [#2713](https://github.com/likec4/likec4/pull/2713)

## [1.51.0](https://github.com/likec4/likec4/compare/v1.50.0...v1.51.0) (2026-03-04)

### 🚀 Features

- **`likec4 lsp` CLI Command**:\
  Added new `likec4 lsp` command to start the LikeC4 language server directly from the CLI. The standalone `likec4-language-server` binary is now deprecated. [#2681](https://github.com/likec4/likec4/pull/2681)

- **Improved `?theme=` URL Parameter**:\
  Theme preferences specified via the `?theme=` URL parameter are no longer persisted to localStorage — the forced color scheme applies only while the parameter is present in the URL. Thanks [@m9810223](https://github.com/m9810223), [#2645](https://github.com/likec4/likec4/pull/2645)

### 🐞 Bug Fixes

- Fixed "View title cannot contain newlines" error when using implicit views with elements that have multi-line titles, closes [#2669](https://github.com/likec4/likec4/issues/2669), [#2672](https://github.com/likec4/likec4/issues/2672)

- Fixed LikeC4 tag color being broken, closes [#2637](https://github.com/likec4/likec4/issues/2637)

## [1.50.0](https://github.com/likec4/likec4/compare/v1.49.0...v1.50.0) (2026-02-21)

### 🚀 Features

- **Draw.io Export & Round-Trip**:\
  Extended Draw.io integration with export options (`layoutOverride`, `strokeColorByNodeId`, `strokeWidthByNodeId`), edge waypoints, and view notation round-trip support. CLI now supports `likec4 export drawio --roundtrip` to preserve layout and styling when re-exporting. Added "Export to Draw.io" button in the app's export menu. Thanks [@sraphaz](https://github.com/sraphaz), [#2630](https://github.com/likec4/likec4/pull/2630), [#2639](https://github.com/likec4/likec4/pull/2639)

- **New MCP Query Tools**:\
  Added 10 new MCP query tools: `query-graph`, `query-incomers-graph`, `query-outgoers-graph`, `query-by-metadata`, `query-by-tags`, `query-by-tag-pattern`, `find-relationship-paths`, `batch-read-elements`, `subgraph-summary`, and `element-diff`. Enhanced `read-project-summary` with serialized project config and optional `metadata` field. Thanks [@ckeller42](https://github.com/ckeller42), [#2638](https://github.com/likec4/likec4/pull/2638)

- **Implicit Scoped Views**:\
  Auto-generate scoped views for elements without explicit views, enabling drill-down navigation out of the box. Configurable via `implicitViews` option in project config (enabled by default). [#2648](https://github.com/likec4/likec4/pull/2648)

- **Derive Technology from Icon**:\
  Automatically derive element technology from icon name when not set explicitly. Elements with `aws:`, `azure:`, `gcp:`, or `tech:` icons will get a human-readable technology label (e.g. `tech:apache-flink` → "Apache Flink"). Can be disabled via `inferTechnologyFromIcon: false` in project config. [#2642](https://github.com/likec4/likec4/pull/2642)

### 🐞 Bug Fixes

- Fixed hollow edge markers (odiamond, oarrow, odot) to display as hollow with background fill instead of solid fill, closes [#2634](https://github.com/likec4/likec4/issues/2634)

- Improved state management and error handling in VSCode extension preview, closes [#2625](https://github.com/likec4/likec4/issues/2625)

## [1.49.0](https://github.com/likec4/likec4/compare/v1.48.0...v1.49.0) (2026-02-13)

> [!IMPORTANT]
> Thanks to [@dkapitan](https://github.com/dkapitan) for sponsoring the project!

### 🚀 Features

- **New `component` Element Shape**:\
  Added new `component` element shape for diagrams. [#2616](https://github.com/likec4/likec4/pull/2616)

  <img width="301" height="211" alt="image" src="https://github.com/user-attachments/assets/0ba4d5dd-fcf0-403c-bb07-ef3e7b3e34c7" />

- **Enhanced VSCode Hover Tooltips**:\
  Hover tooltips in the editor now show relationship counts and clickable links to views containing the element. [#2624](https://github.com/likec4/likec4/pull/2624)

  <img width="400" alt="image" src="https://github.com/user-attachments/assets/d8b40d7d-c3e9-424f-8ad7-6614ce99290b" />

- **Extendable JSON Configs**:\
  JSON configs can now extend other configs and merge styles from them using the `extends` property, so you can share your theme. Closes [#2573](https://github.com/likec4/likec4/issues/2573)

  ```json
  {
    "name": "project-name",
    "extends": [
      "../shared/base-config.json",
      "../shared/theme-config.json"
    ],
    "styles": {
      "defaults": {
        "relationship": {
          "arrow": "vee"
        }
      }
    }
  }
  ```

- **Native MCP Support in VSCode**:\
  LikeC4 Extension registers MCP server definition, enabling native MCP support in VSCode.

- **Review Drifts in Compare Panel**:\
  Added review drifts feature to the compare panel with drifts highlighting and summary panel. Includes reset manual layout button and improved processing state handling.

### 🐞 Bug Fixes

- Fixed compound nodes not respecting border style from defaults, closes [#2501](https://github.com/likec4/likec4/issues/2501)

- Fixed iconColor for custom SVG icons from data URLs by inlining SVG content to enable CSS color inheritance. Thanks [@kaigritun](https://github.com/kaigritun), [#2591](https://github.com/likec4/likec4/pull/2591)

- Fixed title inheritance from specification, closes [#2580](https://github.com/likec4/likec4/issues/2580)

- Fixed MCP server initialization to be stateless

- Fixed "reload" screen in VSCode preview

- Set fixed icon sizes for consistent rendering

## [1.48.0](https://github.com/likec4/likec4/compare/v1.47.0...v1.48.0) (2026-01-27)

### 🚀 Features

- **Icon Customization**:\
  Added icon options with `iconColor`, `iconSize`, and `iconPosition` properties, allowing you to customize their appearance in diagrams.

- **Direct Links to Relationship Views**:\
  Navigate directly to relationship views with dedicated URLs. Thanks [@ckeller42](https://github.com/ckeller42), [#2547](https://github.com/likec4/likec4/pull/2547)

- **Projects Overview in VSCode**:\
  Added command _"LikeC4: Open Projects Overview"_ to VSCode Extension. Improved navigation in the preview panel.

### 🐞 Bug Fixes

- Fixed compound node colors based on element color and depth, improving visual appearance and color contrast for nested elements.

- Fixed export to PNG of sequence diagrams, closes [#2532](https://github.com/likec4/likec4/issues/2532)

- Fixed issue where including additional directories in project stopped working, closes [#2555](https://github.com/likec4/likec4/issues/2555)

- Fixed regression with centering dynamic views when switching between diagram and sequence modes.

- Improved font loading performance by migrating to variable fonts and enhanced diagram bounds calculation with better edge handling.

- Dynamic view steps now inherit technology and description from model relationships and specification relationship kinds, closes [#2541](https://github.com/likec4/likec4/issues/2541)

- Improved cache management in ProjectsManager and ManualLayouts.

- Enhanced export page behavior and enabled D2/DOT/MMD/PUML pages when viewing multiple projects.

## [1.47.0](https://github.com/likec4/likec4/compare/v1.46.4...v1.47.0) (2026-01-04)

### Features

- **diagram**: Added new shapes: `document` and `bucket`
- **diagram**: Added `Projects Overview` diagram, that shows all projects and their relationships in a single view

### Bug Fixes

- [#2520](https://github.com/likec4/likec4/pull/2520) [`5e38c9b`](https://github.com/likec4/likec4/commit/5e38c9b2fced5fc43aee0326204a443d889a9d37) Fixed issue with computation of views with groups, that led to missing relations.

  Exclude imported elements from views if have no relationships and not included explicitly

  Export to json format supports multiple projects, plus:

  - Added `--pretty` option for exporting indented JSON
  - Added `--skip-layout` option to skip layouts and return only computed models
- [#2521](https://github.com/likec4/likec4/pull/2521) [`de2b294`](https://github.com/likec4/likec4/commit/de2b2942322f1a1b0ce4822e40c997ba3fff9e15) Apply border style to element node (previously it was applied to compound nodes and groups), closes [#2502](https://github.com/likec4/likec4/issues/2502)

  Generate Mermaid with expanded Node Shapes (v11.3.0+)

  Improve labels in PlantUML

## [1.46.4](https://github.com/likec4/likec4/compare/v1.46.2...v1.46.3) (2025-12-19)

### Features

- **icons**: Added Bootstrap Icons as bundled icon provider. Use `bootstrap:icon-name` syntax to access over 2,000 icons from [Bootstrap Icons](https://icons.getbootstrap.com/). Example: `icon bootstrap:house`, `icon bootstrap:gear-fill`, closes [#2503](https://github.com/likec4/likec4/issues/2503)

### Bug Fixes

- [#2506](https://github.com/likec4/likec4/pull/2506) [`39dcb77`](https://github.com/likec4/likec4/commit/39dcb77328310970f5d254e5a55f84a7a534524f) - Fixed "exclude" option in project configuration (it was working only with "\*\*/" prefix)
- [#2509](https://github.com/likec4/likec4/pull/2509) [`9b93f25`](https://github.com/likec4/likec4/commit/9b93f25a568f4adba9bce414c0a776ed447c6676) - Fix generated PlantUML diagrams for unsupported names, fixes [#2307](https://github.com/likec4/likec4/issues/2307)

## [1.46.3](https://github.com/likec4/likec4/compare/v1.46.2...v1.46.3) (2025-12-19)

### Bug Fixes

- Remove workspace locks in ProjectsManager, as they lead to race conditions during extension activation. Fixes [#2466](https://github.com/likec4/likec4/issues/2466)
- Fallback to the first project in vite plugin, if `projectId` is not found, instead of erroring out. Closes [#2472](https://github.com/like-c4/likec4/issues/2472)
- Corrected resolution of project's included documents
- Corrected background color of element-details panel in dark mode

## [1.46.2](https://github.com/likec4/likec4/compare/v1.46.1...v1.46.2) (2025-12-19)

### Bug Fixes

- [#2476](https://github.com/likec4/likec4/pull/2476) [`9c5779d`](https://github.com/likec4/likec4/commit/9c5779d872d8de353adf706d1a0edbbcd8bb9671) - Deployment nodes name is wrong derived from instanceOf, fixes [#2387](https://github.com/likec4/likec4/issues/2387)
- Fixed transparent background of the properties window ([#2473](https://github.com/likec4/likec4/issues/2473))

## [1.46.1](https://github.com/likec4/likec4/compare/v1.46.0...v1.46.1) (2025-12-10)

### Bug Fixes

- issue with include syntax / different syntax between in VSCode extension and LikeC4 cli. Thanks @kieronlanning, closes [#2456](https://github.com/likec4/likec4/issues/2456)
- markdown syuntax highlighting
  <img src="https://github.com/user-attachments/assets/cc698fe4-588e-45c0-a9f8-f5adf9f43cfc" />
- increase timeout duration to ensure search panel animation is complete ([c83c9b1](https://github.com/likec4/likec4/commit/c83c9b15989077f902ae35b75abd66e8bd35f547))
- add demo rank example into playground

# [1.46.0](https://github.com/likec4/likec4/compare/v1.45.0...v1.46.0) (2025-12-08)

This release carries a lot of heart from the community. You can see it in behind every PR. Thanks to everyone who contributed time, energy and patience. LikeC4 grows because people choose to build together, and this release is a great example of what that looks like.

### 🐞 Bug Fixes

- Fix notation highlighting on nodes. Thanks @YousefSedik, fixes [#2374](https://github.com/likec4/likec4/issues/2374) ([578e16c](https://github.com/likec4/likec4/commit/578e16c70f6e5c6421fde405478d8c29514474c2))

### 🚀 Features

- Added more than 1800 icons from [svglogos.dev](https://github.com/gilbarbara/logos). Start typing `tech:` and you will find an icon for almost any technology.

- Added relationship metadata tooltips. Thanks @ckeller42, [#2400](https://github.com/likec4/likec4/issues/2400) ([b1abcea](https://github.com/likec4/likec4/commit/b1abcea2ce30a6866cb089f91ae44c9c92027d65))

  <img width="600" src="https://github.com/user-attachments/assets/0de906d6-e836-497f-a82e-529ee5b16e7e" />

- Search now lets you jump straight to the selected item. Thanks @ckeller42, [#1711](https://github.com/likec4/likec4/issues/1711) ([#2428](https://github.com/likec4/likec4/issues/2428)) ([b7a69c4](https://github.com/likec4/likec4/commit/b7a69c46e2bf67b9ee1f5b691004cd629a85245a))

- Added Markdown alerts. closes [#2404](https://github.com/likec4/likec4/issues/2404)

  <img width="600" height="607" alt="image" src="https://github.com/user-attachments/assets/d76b0293-ebf8-45eb-9e57-d3745cd81d83" />

- Added rank constraints to improve layouts. Thanks @yubrshen, [#2416](https://github.com/likec4/likec4/pull/2416), closes [#2370](https://github.com/likec4/likec4/issues/2370)
  ```
  view rank_effect {
    title 'Effect of Rank'

    include A, B, C, D, E, F, G

    rank same { A, B } // of the same rank
    rank source { C, D } // to be at the beginning excluding others
    rank max { F } // to be at the end
  }
  ```
  See [docs](https://likec4.dev/dsl/views/predicates/#rank-constraints) for more details.

- Added `extend` relation syntax ([1fe9e60](https://github.com/likec4/likec4/commit/1fe9e60d87342003e8bff2af4c6ef81b412afef0))
  ```
  model {
    extend frontend -> api "Makes requests" {
      metadata {
        latency_p95 '150ms'
        rate_limit '1000req/s'
      }
    }
  }
  ```
  See [docs](https://likec4.dev/dsl/extend/#extend-relation) for more details.

- Added include option to project config for shared files. Thanks @kieronlanning, [#2425](https://github.com/likec4/likec4/issues/2425) ([b0c7335](https://github.com/likec4/likec4/commit/b0c733566f1d6726691ccbcb627bdc635e7b2255)).\
  See [docs](https://likec4.dev/dsl/config/#include-additional-directories) for more details.

- Added links to `read-element` and `read-deployment` responses in the MCP tools. Thanks @ckeller42, [#2412](https://github.com/likec4/likec4/issues/2412) ([9ce3cee](https://github.com/likec4/likec4/commit/9ce3cee7a625613c728717c4188fd00fb47cc88f))

- Sync manual layout with latest changes and highlight drifted edges in compare view.

  <img width="600" src="https://github.com/user-attachments/assets/cb8a2abb-1bf2-4228-8acd-acb2338b885b" />

- Added edit mode in the dev server.
  Now you can adjust your view layouts in the browser, without opening in IDE (plus remember, you can always Ctrl/Cmd + Z to undo).

# [1.45.0](https://github.com/likec4/likec4/compare/v1.44.0...v1.45.0) (2025-11-23)

### 🚀 Features

- **cli:** add `--project` option to export command
- **react:** enable media print functionality
- **react:** persist the view state on navigation, closes [#1325](https://github.com/likec4/likec4/issues/1325)

### 🐞 Bug Fixes

- **manual-layouts:** view size for manual layouts, fixes [#2382](https://github.com/likec4/likec4/issues/2382)
- **manual-layouts:** manual layouts migration did not work for default project
- **manual-layouts:** handle local icon paths

# [1.44.0](https://github.com/likec4/likec4/compare/v1.43.0...v1.44.0) (2025-11-10)

> [!NOTE]
> **💖 Thanks to Our Sponsors**\
> Huge thanks to everyone supporting LikeC4 — your sponsorships make continued development possible.
>
> If you find LikeC4 valuable, consider becoming a sponsor. Every contribution helps keep the project alive and evolving.

### 🚀 Features

- **cli:** add --port CLI argument and use PORT environment variable, thanks @aorwall
  [#2360](https://github.com/likec4/likec4/pull/2360) ([201da2f](https://github.com/likec4/likec4/commit/201da2f769f904bfac5882e8a7a9637ef7184989))

- **Manual Layouts:**.\
  This release brings major improvements to manual layout management — focused on stability, transparency, and easier collaboration.\
  Discussion: [#2288](https://github.com/likec4/likec4/discussions/2288)

  1. **Manual layout used by default**.\
     Previously, manual layouts were applied as a base layer, and additional changes were added on top — often causing unwanted shifts.\
     Now, if a manual layout exists for a view, it’s used directly, without auto-adjustments.\
     Warnings appear if the layout drifts from the model.\
     Most non-layout properties (titles, icons, colors, etc.) are still auto-applied — but only when they don’t affect layout.

     <img src="https://github.com/user-attachments/assets/e73e8d37-bc1a-425d-986b-5d0cebe4ca6b" />

  2. **Snapshots persistence**.\
     Manual layouts are now saved as individual `.snap` files (`<view-id>.likec4.snap`) inside the `.likec4/` folder.\
     This makes tracking changes and version control far simpler.\
     You can customize the output folder via project config:

     ```json
     {
       "name": "project-name",
       "manualLayouts": {
         "outDir": ".likec4"
       }
     }
     ```

  3. **Compare with latest**.\
     You can now compare your manual layout with the latest auto-generated version to detect drift after model changes.\
     Currently, only a “Reset to latest” action is available — more options will follow.

     https://github.com/user-attachments/assets/46360794-d856-4216-8cef-857d976a4e5f

  4. **Connections editing improvements**.\
     Connections are no longer static — control points now move responsively when you adjust nodes.

  5. **Undo**.\
     Manual layout editing now supports standard undo shortcuts (Ctrl/Cmd + Z).

  6. **Migrate manual layouts**.\
     VSCode extension helps migrate existing manual layouts to the new snapshot-based system

     <img src="https://github.com/user-attachments/assets/c5edede7-0622-4554-a130-c53b8cb01060" />

### 🐞 Bug Fixes

- **react**: don't scroll entire page when showing menu if diagram is embedded, thanks @AlbertBrand, [#2357](https://github.com/likec4/likec4/pull/2357) ([90f1ed6](https://github.com/likec4/likec4/commit/90f1ed65ef35df4b6ae73e486f17511b249386bd))
- **react**: remove experimentalEdgeEditing prop from various components ([1cd32b8](https://github.com/likec4/likec4/commit/1cd32b898e2a2b931443996e79fc23313039d0fb))
- undefined tag color when adding tag in model builder ([f48b8a8](https://github.com/likec4/likec4/commit/f48b8a84db2b8f80d11bdc2ba6f079eac019d78c)), closes [#2355](https://github.com/likec4/likec4/issues/2355)

# [1.43.0](https://github.com/likec4/likec4/compare/v1.42.1...v1.43.0) (2025-10-25)

### 🚀 Features

- **Multi-metadata support**\
  You can also use arrays for metadata values
  ```zig
  model {
    app = application 'App' {
      metadata {
        tags ['frontend', 'react', 'typescript']
        environments ['dev', 'staging', 'prod']
        version '2.1.0'
      }
    }
  }
  ```

  [📖 Documentation](https://likec4.dev/dsl/model/#array-values)

  Thanks to @kieronlanning for such a great contribution\
  PR: [#2306](https://github.com/likec4/likec4/issues/2306) and [#2313](https://github.com/likec4/likec4/issues/2313)

- **Revamp landing page**\
  ![SCR-20251025-czqz](https://github.com/user-attachments/assets/59822d1e-5892-4306-9ce7-a9e0ba57880a)

### 🐞 Bug Fixes

- **config:** make json schema stricter ([#2318](https://github.com/likec4/likec4/issues/2318))

## [1.42.1](https://github.com/likec4/likec4/compare/v1.42.0...v1.42.1) (2025-10-07)

### 🐞 Bug Fixes

- regression with relationships layout, closes [#2282](https://github.com/likec4/likec4/issues/2282)

# [1.42.0](https://github.com/likec4/likec4/compare/v1.41.0...v1.42.0) (2025-09-30)

### 🚀 Features

- **Theme & Styling Customization**\
  One of the most requested features is finally here — the ability to override the default theme and customize styling.\
  Check out [Styles Customization Docs](https:///likec4.dev/dsl/config/#styles-customization).

- **Dynamic Views Enhancements**
  - DSL supports continuous steps `A -> B -> C -> ....` [docs](https://likec4.dev/dsl/views/dynamic/#continuous-steps)
  - Explicit order of actors [docs](https://likec4.dev/dsl/views/dynamic/#order-of-actors)
  - Webcomponents: `dynamic-variant` attribute
    ```html
    <likec4-view view-id="index" dynamic-variant="sequence" />
    ```
  - Export Sequence Views to PNG
    ```sh
    # Exports views matching use-case* using sequence layout
    likec4 export png -f "use-case*" --sequence src/likec4
    ```

- **VSCode Improvements**
  - VSCode preview now navigates to the source of a step
  - Local files can now be displayed in the VSCode preview (first Copilot contribution, [#2218](https://github.com/likec4/likec4/issues/2218))

- **Other Improvements**
  - Sourceless relationships are now supported on extended elements, closes [#2114](https://github.com/likec4/likec4/issues/2114)
  - @gjveld added neovim instructions [#2266](https://github.com/likec4/likec4/issues/2266)

### 🐞 Bug Fixes

- add relative paths to types and module fields in icons package.json ([aa83914](https://github.com/likec4/likec4/commit/aa83914f95140564afca4cce389358878599ded1))
- enable error throwing in zx shell commands for CLI build tests ([4f5438d](https://github.com/likec4/likec4/commit/4f5438d3c590c6be4c09fee794e7e8387103b28f))
- invalid style replacements in shadowroot ([16fa684](https://github.com/likec4/likec4/commit/16fa684bba2093baf16bf84fd28391b168e35883))
- normalize package.json types/module paths by removing leading ./ prefix ([ef03ec3](https://github.com/likec4/likec4/commit/ef03ec3fdd4651aa46d7f26c27e3b1918a9164f2))
- npm engine warnings by updating Node.js version ranges from tilde to caret/gte ([#2270](https://github.com/likec4/likec4/issues/2270)) ([e87d3f5](https://github.com/likec4/likec4/commit/e87d3f54ea58a2acd39c0b8bfa32911c8a510bfc))
- png export fails on single file static page ([242cf4e](https://github.com/likec4/likec4/commit/242cf4e1f9ad1dc23ba9b9459ff281386e7e6978)), closes [#2237](https://github.com/likec4/likec4/issues/2237)
- **react:** embedded sequence starts walkthrough on edge click ([6685a23](https://github.com/likec4/likec4/commit/6685a23a2a0e897ccf50e0883641433ff3024860))
- **react:** search on description/summary not working ([#2242](https://github.com/likec4/likec4/issues/2242)) ([80252e0](https://github.com/likec4/likec4/commit/80252e023f22b8bfc7ff9294fad72551c5df9652)), closes [#2239](https://github.com/likec4/likec4/issues/2239)
- sequence view goes to negative coordinates ([beda70d](https://github.com/likec4/likec4/commit/beda70de566b425bdd96388df94ef23e4793fcee))

# [1.41.0](https://github.com/likec4/likec4/compare/v1.40.0...v1.41.0) (2025-09-16)

### 🚀 Features

- **Summary**\
  Elements may have a short `summary`, and `description` becomes a "long description"\
  If `summary` is provided, it will be shown on the diagram, and `description` in the details dialog.\
  Closes [#2218](https://github.com/likec4/likec4/issues/2218)

# [1.40.0](https://github.com/likec4/likec4/compare/v1.39.5...v1.40.0) (2025-09-14)

### 🚀 Features

- **Sequence view**

  <img alt="dynamic-variant-sequence" src="https://github.com/user-attachments/assets/0e811ecc-f6a1-4377-a4de-c347531bb7e5" />

  Now dynamic views support two variants: `diagram` and `sequence`.

  The sequence variant comes with a few limitations:
  - only connections with _leaf_ elements are supported
  - export to image is not yet available (_coming soon_)

### Bug Fixes

- consolidate size handling with new `ensureSizes` utility ([#2222](https://github.com/likec4/likec4/issues/2222)) ([230bac5](https://github.com/likec4/likec4/commit/230bac5e2634ab709ff88c5f16c495da562799ea)), closes [#2220](https://github.com/likec4/likec4/issues/2220)
- **formatter:** fixed formatting of quotes in markdown fields, thanks @pavelpykhtin, closes [#2147](https://github.com/likec4/likec4/issues/2147) ([#2223](https://github.com/likec4/likec4/issues/2223)) ([15af4e9](https://github.com/likec4/likec4/commit/15af4e932ca2c79ee894109ff3dab56527a64c8f))

## [1.39.5](https://github.com/likec4/likec4/compare/v1.39.4...v1.39.5) (2025-09-11)

### 🐞 Bug Fixes

- **vscode:** VS Code extension crashed, downgrade fdir to 6.4.0 ([efea140](https://github.com/likec4/likec4/commit/efea1407cc9e326c2dbe75f0d990fc9cb34f9779)), closes [#2215](https://github.com/likec4/likec4/issues/2215)

## [1.39.4](https://github.com/likec4/likec4/compare/v1.39.3...v1.39.4) (2025-09-10)

### 🐞 Bug Fixes

- **react:** clicking on the same item in the browser list twice or more does not hide the list ([9b2198e](https://github.com/likec4/likec4/commit/9b2198e98f18a6b613d74c02660c823013f09db0)), closes [#2199](https://github.com/likec4/likec4/issues/2199)
- **cli:** `build` command produces broken static site, closes [#2213](https://github.com/likec4/likec4/issues/2213)

## [1.39.3](https://github.com/likec4/likec4/compare/v1.39.2...v1.39.3) (2025-09-09)

### 🐞 Bug Fixes

- **config:** improve programmatic configs ([b8122c3](https://github.com/likec4/likec4/commit/b8122c340ba139c48a885edb4d663cc56172fd07))
  - Avoid redundant bundling
  - Fix issue with loading TS/JS configs when using globally installed `likec4`

## [1.39.2](https://github.com/likec4/likec4/compare/v1.39.1...v1.39.2) (2025-09-08)

### 🐞 Bug Fixes

- **vscode:** improve indentation rules and extension activation ([9bf99d0](https://github.com/likec4/likec4/commit/9bf99d03e9c9fe7756e75c146ef892957555c78d))
- **cli:** optimize bundle chunking and update treeshake preset for better code splitting ([f1a881d](https://github.com/likec4/likec4/commit/f1a881d5027e15d76a3d066934d315044dba87e5))
- **vscode:** show view ID as fallback title in diagram preview panel ([3f10fe4](https://github.com/likec4/likec4/commit/3f10fe4864410ea7f6116468a8232d6e7c2a4c23))

## [1.39.1](https://github.com/likec4/likec4/compare/v1.39.0...v1.39.1) (2025-09-06)

### 🐞 Bug Fixes

- **app:** index page takes a long time to load the preview of the views ([5f98bc4](https://github.com/likec4/likec4/commit/5f98bc4e674bd508cee921b6e2a8df70a0d4bc4b)), closes [#2194](https://github.com/likec4/likec4/issues/2194)
- **docker:** Pre-built image is broken in 1.39.0 ([6370240](https://github.com/likec4/likec4/commit/63702406f6ff29713a17bd05e7e8b8dd84cd4161)), closes [#2196](https://github.com/likec4/likec4/issues/2196)

# [1.39.0](https://github.com/likec4/likec4/compare/v1.38.1...v1.39.0) (2025-09-05)

### 🚀 Features

- **Image alias support**.
  In your config
  ```json
  {
    "name": "project-name",
    "imageAliases": {
      "@": "./images",
      "@root": "../../some-more-images"
    }
  }
  ```
  In your DSL
  ```zig
  model {
    serviceA = service {
      icon: @/service-a.png
    }

    serviceB = service {
      icon: @root/service-b.png
    }
  }
  ```
  Thanks to @kieronlanning, [#2174](https://github.com/likec4/likec4/pull/2174), [c05d300](https://github.com/likec4/likec4/commit/c05d3001c2abaa880f4b43a09005327f23dfa1d4)

  [📖 Documentation](https://likec4.dev/dsl/config/#image-aliases)

- **Custom generators**.
  Use TypeScript/JavaScript as project config
  ```ts
  // likec4.config.ts
  import { defineConfig } from '@likec4/config'

  export default defineConfig({
    name: 'my-project',
    title: 'My Project',
    generators: {
      'hello': async ({ likec4model, ctx }) => {
        // do something
      },
    },
  })
  ```
  Use with CLI:
  ```sh
  likec4 gen hello
  ```

  [📖 Documentation](https://likec4.dev/dsl/config/programmatic/)

- **mcp:** use `@likec4/mcp` as CLI ([docs](https://github.com/likec4/likec4/tree/v1.39.0/packages/mcp#usage-as-cli)) ([0ba9786](https://github.com/likec4/likec4/commit/0ba978662981728d84aa233c88e67fa5e8d6a9bd))
- **mcp:** search for elements with metadata key ([0a0eed6f](https://github.com/likec4/likec4/commit/0a0eed6f0cb50a5c952dd37cbae4de2a5cadf33c))
- **config:** published config schema
  ```json
  {
    "$schema": "https://likec4.dev/schemas/config.json",
    "name": "project-name"
  }
  ```

### 🐞 Bug Fixes

- **vite-plugin:** vite build hangs when using the LikeC4 vite plugin ([032f059](https://github.com/likec4/likec4/commit/032f059daca11c3bdf8ba03a6c27a953b3458aeb)), closes [#2170](https://github.com/likec4/likec4/issues/2170)
- **react:** Dynamic View notes are no longer displaying, closes [#2162](https://github.com/likec4/likec4/issues/2162), thanks @cry999

## [1.38.1](https://github.com/likec4/likec4/compare/v1.38.0...v1.38.1) (2025-08-20)

### Bug Fixes

- **vscode:** multi-projects on Windows ([#2167](https://github.com/likec4/likec4/issues/2167)) ([4f3caf6](https://github.com/likec4/likec4/commit/4f3caf6025aa5d55fd15bab875f26d1ef346b7c3))

# [1.38.0](https://github.com/likec4/likec4/compare/v1.37.0...v1.38.0) (2025-08-16)

### 🚀 Features

- **Enhanced MCP:**
  - Switched to **Streamable Transport** (update path from `/sse` → `/mcp`):

    ```json
    {
      "mcpServers": {
        "likec4": {
          "url": "http://localhost:33335/mcp"
        }
      }
    }
    ```
  - Added detailed instructions and tool descriptions
  - New tool: **`find-relationships`** — discover relationships between elements.
    > Example: _“Export to CSV all relationships between Backend and 'Amazon SQS'”_
  - Added filesystem watcher, that keeps the model always in sync

- **New CLI command:**\
  Introduced `likec4 mcp` for starting the server manually:
  ```sh
  likec4 mcp --port 1234 ./src
  ```

# [1.37.0](https://github.com/likec4/likec4/compare/v1.36.1...v1.37.0) (2025-08-14)

### 🚀 Features

- **Relationship details:**\
  On-hover panel now shows richer data and supports Markdown in descriptions:

  <img  alt="SCR-20250811-qzpg" src="https://github.com/user-attachments/assets/5615f377-bb32-4b95-9c14-ddda78aa38e1" />

- **Enhanced multi-project support :**\
  The VSCode extension now automatically watches and reloads project configurations.\
  Added a new `LikeC4: Reload projects` command for manual refresh.

### 🐞 Bug Fixes

- Improved hot-reload ([1a66f47](https://github.com/likec4/likec4/commit/1a66f477e12b39e9844592e00ba9c37d21e1caba), [993a691](https://github.com/likec4/likec4/commit/993a6915893c585cea2b58e9ec8b55f197f4c35d))
- Fixed code block styling within Markdown ([b234cd5](https://github.com/likec4/likec4/commit/b234cd5cc1ea0147c6d4ef8886d9b404cb0c43eb))
- Better error handling and loading states in VSCode preview ([0df069d](https://github.com/likec4/likec4/commit/0df069d8336e1ba17948b9a4f4d5b32828562dba))
- Resolved name conflicts in multi-project setups ([c53f127](https://github.com/likec4/likec4/commit/c53f127b1fe6af81658c2eb8dc6b8e41f6162465)), closes [#2099](https://github.com/likec4/likec4/issues/2099)
- View titles are now parsed as single lines ([35eeba4](https://github.com/likec4/likec4/commit/35eeba4b36621c971ade6ea4f9c81d55db0258b5)), closes [#2148](https://github.com/likec4/likec4/issues/2148)
- Fixed PNG export issues ([64199cf](https://github.com/likec4/likec4/commit/64199cfacdc81be029a32406bcb37f0fdc533869)), closes [#1211](https://github.com/likec4/likec4/issues/1211)
- Corrected multi-line description rendering with extra whitespace ([e3e4f31](https://github.com/likec4/likec4/commit/e3e4f3110d5c11674c9b80d3ff085386cc175621)), closes [#2055](https://github.com/likec4/likec4/issues/2055)
- Added Markdown support in `with` overrides block ([acef3c0](https://github.com/likec4/likec4/commit/acef3c04ee58a319afaa1542e27d169cb52aeca8))
- Excluded files are now skipped from parsing and validation ([6a600d2](https://github.com/likec4/likec4/commit/6a600d271e396c3de69cbf1d184b8bf2d8526c5f))

## [1.36.1](https://github.com/likec4/likec4/compare/v1.36.0...v1.36.1) (2025-08-08)

### Bug Fixes

- **lsp:** handle case, when workspace not yet initialized ([ac42915](https://github.com/likec4/likec4/commit/ac429154f17a7f1c4a120f057ca066472bef3e60))
- **react:** adjust navigation panel styles and icon dimensions for better mobile support ([cf4785f](https://github.com/likec4/likec4/commit/cf4785fdf4bc65e686b86dc1b906ceff7eccf4d6))
- **react:** `CurrentViewModel` maybe empty in dev mode ([256214e](https://github.com/likec4/likec4/commit/256214ef8c1e726e4c1d90ad5c50f67a3432f863))

# [1.36.0](https://github.com/likec4/likec4/compare/v1.35.0...v1.36.0) (2025-08-08)

### 🚀 Features

- **dynamic-view:** support markdown in dynamic view notes (not rendered yet), thanks @cry999, [#2122](https://github.com/likec4/likec4/pull/2122) ([7017cf9](https://github.com/likec4/likec4/commit/7017cf94c224b5d187492f388de2be536e256ea9))
- **api:** include project data into model and display title from likec4rc in UI, thanks @pavelpykhtin, [#2103](https://github.com/likec4/likec4/pull/2103), closes [#2097](https://github.com/likec4/likec4/pull/20-9) ([9f72907](https://github.com/likec4/likec4/commit/9f72907686594da7ef1a712539ca7a8b6c417198))
- **react:** switch project from navigation panel ([e0feea0](https://github.com/likec4/likec4/commit/e0feea0dec6c49973468c41bd8af494651f7a54b))
- **react:** dropdown with View details ([f010bed](https://github.com/likec4/likec4/commit/f010bed825ef7667a066cc95be0c87e737712bd8))

### Bug Fixes

- **docker:** correct Playwright version, closes [#2132](https://github.com/likec4/likec4/issues/2132)
- **vscode:** Client LikeC4 Language Server: connection to server is erroring ([#2131](https://github.com/likec4/likec4/issues/2131)) ([5f16746](https://github.com/likec4/likec4/commit/5f16746028b00b706d51e44b4deb0ba6deb43af0))
- **vscode:** improve state management and error handling in preview panel ([846b9a4](https://github.com/likec4/likec4/commit/846b9a4918f9c7ab2be9aae54cf81954314ec03a))
- **react:** correct scopes for embedded markdown ([0bb9e1a](https://github.com/likec4/likec4/commit/0bb9e1a1e3f17d80c039229f2c00d20f486e9dfd))
- **react:** font family in webcomponents ([504c4a3](https://github.com/likec4/likec4/commit/504c4a3dc50394d63d7ca6902e26ca11c492c392))

# [1.35.0](https://github.com/likec4/likec4/compare/v1.34.2...v1.35.0) (2025-08-02)

### 🚀 Features

- **Organize Views**\
  You can organize views into folders to keep the workspace clean and easy to navigate.\
  Use the `/` in the view titles:

  ```zig
  views {
    deployment view {
      title 'Deployment / Production'    
    }
  }
  ```

  New navigation panel.

  Example:
  <img src="https://github.com/user-attachments/assets/a3404237-2cce-4a08-acb0-58c65601c33d" />

  [📖 Documentation](https://likec4.dev/dsl/views/organize/)

- **Extended specification**\
  You may define `title`, `description` and `links` in specification, if it is common for all of the kind:
  ```zig
  specification {
    element mobileApp {
      title 'Mobile App'
      description 'Universal mobile application'
    }
  }
  ```
  thanks @CookiesEater, ([#2111](https://github.com/likec4/likec4/issues/2111))

- color of text in elements is now calculated with chroma-js and based on APCA algorithm to determine the best contrast, [#2100](https://github.com/likec4/likec4/issues/2100), thanks @Kiiv
- **cli:** added `title` option to `serve` command [#2098](https://github.com/likec4/likec4/issues/2098), closes [#2096](https://github.com/likec4/likec4/issues/2096), thanks @pavelpykhtin

### Bug Fixes

- **core:** do not create loop connections from descendant selectors, [#2118](https://github.com/likec4/likec4/issues/2118), closes [#2117](https://github.com/likec4/likec4/issues/2117), thanks @pavelpykhtin
- improve stability of the manual layout on model/view changes, [#2086](https://github.com/likec4/likec4/issues/2086), thanks @pavelpykhtin

## [1.34.2](https://github.com/likec4/likec4/compare/v1.34.1...v1.34.2) (2025-07-01)

### Bug Fixes

- **cli:** can't generate single page html ([19bb4fb](https://github.com/likec4/likec4/commit/19bb4fbd93f40f58e185c3a41b54e6085de5a2ba)), closes [#2076](https://github.com/likec4/likec4/issues/2076)

## [1.34.1](https://github.com/likec4/likec4/compare/v1.34.0...v1.34.1) (2025-07-01)

### Bug Fixes

- **vscode:** request likec4/layout-view failed, closes [#2073](https://github.com/likec4/likec4/issues/2073)

# [1.34.0](https://github.com/likec4/likec4/compare/v1.33.0...v1.34.0) (2025-07-01)

### 🚀 Features

- **Docker**

  ```sh
  docker run -v $PWD:/data ghcr.io/likec4/likec4 build -o dist
  ```

  Long-baked [#1840](https://github.com/likec4/likec4/issues/1840), supports everything from CLI.\
  [📖 Documentation](https://likec4.dev/tooling/docker/)

### Improvements

- **cli:** title option in cli, thanks @pavelpykhtin ([#2056](https://github.com/likec4/likec4/issues/2056)) ([f4cfbe1](https://github.com/likec4/likec4/commit/f4cfbe1771f2a01e0db008038bb17e7ec21d141c)), closes [#1942](https://github.com/likec4/likec4/issues/1942)
- **dsl:** short syntax for constraints on kind, thanks @pavelpykhtin ([#2054](https://github.com/likec4/likec4/issues/2054)) ([0d16fe8](https://github.com/likec4/likec4/commit/0d16fe883bccabfb8ff2e07e64f33b0ff654442d)), closes [#1994](https://github.com/likec4/likec4/issues/1994)
- **mcp:** improve MCP tools with structured outputs, aware of metadata, and can "open" the preview if needed ([cfe23f8](https://github.com/likec4/likec4/commit/cfe23f853405c5e4a25f2db2e91435640ba3d766))

### Bug Fixes

- **dev-env:** aux.* files renamed to match windows constraints on reserved filenames, thanks @pavelpykhtin ([92f6cff](https://github.com/likec4/likec4/commit/92f6cffbf185be310842aafba99ecc7657100180))
- **dsl:** element identifier conflict with HEX ([#2050](https://github.com/likec4/likec4/issues/2050)) ([8059b10](https://github.com/likec4/likec4/commit/8059b1094e420e4bbf0b78190eade97553edc008)), closes [#2049](https://github.com/likec4/likec4/issues/2049)
- **dsl:** spec parsing bug with boolean strings ([105ffc0](https://github.com/likec4/likec4/commit/105ffc06d4a7f131de8c3e94ffa2980239c62bce)), closes [#2057](https://github.com/likec4/likec4/issues/2057)
- **formatter:** Fixed handling of internal quotes, thanks @pavelpykhtin [#2005](https://github.com/likec4/likec4/issues/2005) ([3f8f8df](https://github.com/likec4/likec4/commit/3f8f8df35d03b7fe6db13f6798c05aa91345134b))

# [1.33.0](https://github.com/likec4/likec4/compare/v1.32.2...v1.33.0) (2025-06-25)

### 🚀 Features

- **Markdown**

  Strings with triple qoutes (`""" markdown """` or `''' markdown '''`) are now parsed as Markdown.\
  This is the first step in adopting Markdown support, and it’s currently limited to descriptions only:

  ```zig
  model {
    mobile = application {
      description '''
        ### Multi-platform application

        [React Native](https://reactnative.dev)
      '''
    }

    web = application {
      description """
        ### Web Application

        > Provides services to customers through
        > the web interface.

        | checks     |     |
        | :--------- | :-- |
        | check 1    | ✅  |
        | check 2    | ⛔️  |
        | check 3    | ✅  |
      """
    }
  }
  ```
  Closes [#1124](https://github.com/likec4/likec4/issues/1124)

### Bug Fixes

- **dsl:** resilient parser for specification tags ([ba9619b](https://github.com/likec4/likec4/commit/ba9619b9d1b5bd996c5fbe136890f9b1cbf579aa))
- **api:** inherit deployed instances titles from model ([5cc6ac5](https://github.com/likec4/likec4/commit/5cc6ac5d7db1bdad1fc235100eef49c0841cb53d))
- **layout:** round font size values to prevent decimal pixel sizes in graphviz labels ([199c024](https://github.com/likec4/likec4/commit/199c024dd83b70c8ba2d36071b0a32d58a52d3ab))

## [1.32.2](https://github.com/likec4/likec4/compare/v1.32.1...v1.32.2) (2025-06-16)

### Bug Fixes

- memory leak on MCP server restarts ([0b01bb4](https://github.com/likec4/likec4/commit/0b01bb434944cc0a73c5ffd7c8f60f97544e67bc))
- relationship descriptions not displayed in tooltip, closes [#1981](https://github.com/likec4/likec4/issues/1981)

### Improvements

- show error message if MCP server fails to start
- validate project name ([#2008](https://github.com/likec4/likec4/issues/2008))
- improve error logging in vscode extension (to help with [#1716](https://github.com/likec4/likec4/issues/1716))

## [1.32.1](https://github.com/likec4/likec4/compare/v1.32.0...v1.32.1) (2025-06-12)

### Bug Fixes

- impossible to open elements in navigation menu since 1.32.0, closes [#1996](https://github.com/likec4/likec4/issues/1996)

### Improvements

- **dsl:** support rgb and rgba colors
  ```zig
  specification {
    tag deprecated {
      color rgba(44, 8, 128, 0.9)
    }
  }
  ```

- **dsl:** support escaped quotes in string literals
  ```zig
  specification {
    service cloud 'Cloud\'s Systems' 
    service cloud "Cloud\"s Systems"
  }
  ```

# [1.32.0](https://github.com/likec4/likec4/compare/v1.31.0...v1.32.0) (2025-06-10)

### 🚀 Features

- **Tag colors**\
  Now it is possible to assign colors to tags:
  ```zig
  specification {
    tag deprecated {
      color #FF0000
    }
  }
  ```
  Tags are displayed by default (you can disable by `enableElementTags={false}` on React component):\
  <img width="297" alt="SCR-20250610-moth" src="https://github.com/user-attachments/assets/9cab8ac1-1ca5-4881-ab67-0cbf1af6fffc" />

  [📖 Documentation](https://likec4.dev/dsl/specification/#tag)

- **Tags for kinds**

  ```zig
  specification {
    // Now every kafka-topic will be marked with the infra and data-lake tags
    element kafka-topic {
      #infra #data-lake
    }
    tag infra
    tag data-lake
  }
  ```

- **Export to PlantUML**
  ```sh
  likec4 gen plantuml
  ```
  thanks @pavelpykhtin, closes [#1953](https://github.com/likec4/likec4/issues/1953)

### Bug Fixes

- **language-server:** resolving dependency issue, thanks @mattwahl ([#1989](https://github.com/likec4/likec4/issues/1989)) ([8804808](https://github.com/likec4/likec4/commit/8804808fd8d2cade94c138750494c88207c205ba))
- **lsp:** Fixed lsp renaming for tags and relation kinds, thanks @pavelpykhtin [#1819](https://github.com/likec4/likec4/issues/1819) ([#1988](https://github.com/likec4/likec4/issues/1988)) ([7fa1e06](https://github.com/likec4/likec4/commit/7fa1e063fed7e71a5bd2c15c3a8a37fbc38c549a))
- **vscode:** VS Code plugin shows `[object Object]` for instanceOf target in hover tooltip ([#1955](https://github.com/likec4/likec4/issues/1955)) ([0334a7d](https://github.com/likec4/likec4/commit/0334a7dcfca122c0806db7d4585e754f4f0a08d1)), closes [#1948](https://github.com/likec4/likec4/issues/1948)

### Improvements

Refactored `@likec4/core`, providing type-safe models.\
[📖 Documentation](https://github.com/likec4/likec4/blob/main/packages/core/README.md)

# [1.31.0](https://github.com/likec4/likec4/compare/v1.30.0...v1.31.0) (2025-05-25)

### 🚀 Features

- **Custom renderers**\
  More customization coming, you can control how elements are rendered, add your action buttons or extra details:
  ```tsx
  import { LikeC4Diagram } from '@likec4/diagram'
  import {
    ElementActions,
    ElementDetailsButtonWithHandler,
    elementNode,
    ElementNodeContainer,
    ElementShape,
    ElementTitle,
    ElementToolbar,
    IfNotReadOnly,
  } from '@likec4/diagram/custom'
  import { IconPlus } from '@tabler/icons-react'

  const customNodes = {
    element: elementNode(({ nodeProps, nodeModel }) => (
      <ElementNodeContainer nodeProps={nodeProps}>
        <ElementShape {...nodeProps} />
        <ElementTitle {...nodeProps} />
        {/* Add extra buttons */}
        <ElementActions
          {...nodeProps}
          extraButtons={[
            {
              key: 'plus',
              icon: <IconPlus />,
              onClick: () => console.log('extra'),
            },
          ]}
        />
        {/* Add extra info */}
        <div style={{ position: 'absolute', bottom: 0 }}>
          {nodeModel.element.getMetadata('your-attr')}
        </div>
      </ElementNodeContainer>
    )),
  }

  function App() {
    return (
      <LikeC4Diagram
        view={view}
        renderNodes={customNodes}
      />
    )
  }
  ```
  [📖 Documentation](https://likec4.dev/tooling/react/)

- **Quotes Formatting**\
  VSCode extension allows to configure preferred quote style.\
  (thanks @pavelpykhtin, closes [#1772](https://github.com/likec4/likec4/issues/1772))

# [1.30.0](https://github.com/likec4/likec4/compare/v1.29.1...v1.30.0) (2025-04-27)

### 🚀 Features

- **Local icons**
  ```zig
  model {
    pg = service 'PostgreSQL' {
      style {
        // local image, relative to current file
        icon ../postgresql.svg
      }
    }
  }
  ```
  Thanks, @kieronlanning, for the long-awaited feature, closes [#1439](https://github.com/likec4/likec4/issues/1439)

### Bug Fixes

- **cli:** export png fails due to chromiumSandbox ([20d7a49](https://github.com/likec4/likec4/commit/20d7a499368947da5a536c44d47b3c521cbd63f5)), closes [#1885](https://github.com/likec4/likec4/issues/1885)
- extra padding to fix PNG export cropping issue ([ac14d1b](https://github.com/likec4/likec4/commit/ac14d1bb6d1a3316c45905937ca117edcfbd4daa)), closes [#1857](https://github.com/likec4/likec4/issues/1857)

## [1.29.1](https://github.com/likec4/likec4/compare/v1.29.0...v1.29.1) (2025-04-25)

### Improvements

- dynamic document title, closes [#1875](https://github.com/likec4/likec4/issues/1875)

### Bug Fixes

- **dsl:** 'none' icon value does not have any effect ([ef6d33e](https://github.com/likec4/likec4/commit/ef6d33e65de3bdacb59563036432482190071804))
- **cli:** build multi-projects ([3554f59](https://github.com/likec4/likec4/commit/3554f590fb5c7591d18f3987f18f73871032b19e))
- **cli:** export multi-projects ([ccb2347](https://github.com/likec4/likec4/commit/ccb2347c17131cbbc1b34eb3889f716f2a404efd))

# [1.29.0](https://github.com/likec4/likec4/compare/v1.28.1...v1.29.0) (2025-04-16)

### 🚀 Features

- **MCP Server**\
  [📖 Documentation](https://likec4.dev/tools/mcp/)

- Filter option to `export` command for selective view export by ID
  ```sh
  likec4 export png --filter="team1*" --filter="index" .
  ```

### Bug Fixes

- **diagram:** use Context.Provider instead of bare Context for react 18 compatibility, closes [#1858](https://github.com/likec4/likec4/issues/1858)
- **lsp:** dont log to stdout, as it breaks LSP usage with `--stdio`

## [1.28.1](https://github.com/likec4/likec4/compare/v1.28.0...v1.28.1) (2025-04-11)

### Bug Fixes

- **export:** relationships not rendered correctly when exporting to PNG, closes [#1707](https://github.com/likec4/likec4/issues/1707)
- **diagram:** strange glitches on mouse hover in search view, closes [#1798](https://github.com/likec4/likec4/issues/1798)
- **vscode:** apply style changes in deployment views
- **react:** mark `react` as peerDependency with relaxed semver range (compatible with react 18 and 19)

# [1.28.0](https://github.com/likec4/likec4/compare/v1.27.3...v1.28.0) (2025-04-09)

This release improves multi-projects support

### 🚀 Features

- **imports**\
  Reference elements from other projects

  ```zig
  import { serviceA } from 'projectA'

  model {
    serviceB = service {
      -> serviceA.api 'calls serviceA'
    }
  }
  ```

- **excludes**\
  Exclude files in the config file

  ```json
  {
    "name": "project-name",
    "exclude": [
      "**/node_modules/**/*"
    ]
  }
  ```

[📖 Read the documentation](https://likec4.dev/dsl/projects/)

## [1.27.3](https://github.com/likec4/likec4/compare/v1.27.2...v1.27.3) (2025-04-02)

### Bug Fixes

- regression: buttons on elements do not work anymore when clicked, closes [#1797](https://github.com/likec4/likec4/issues/1797)

### Improvements

- build embed url with respect to the current history mode, thanks @pavelpykhtin, closes [#1678](https://github.com/likec4/likec4/issues/1678) ([#1795](https://github.com/likec4/likec4/issues/1795))

## [1.27.2](https://github.com/likec4/likec4/compare/v1.27.1...v1.27.2) (2025-04-01)

### Bug Fixes

- hovering notation did not highlight elements anymore, closes [#1681](https://github.com/likec4/likec4/issues/1681)
- color style definition not respected in 1.27.1, closes [#1785](https://github.com/likec4/likec4/issues/1785)

### Improvements

- Navigate to relationship details from RelationshipsBrowser

## [1.27.1](https://github.com/likec4/likec4/compare/v1.27.0...v1.27.1) (2025-03-28)

### Bug Fixes

- react component links error ([#1771](https://github.com/likec4/likec4/issues/1771)), closes [#1728](https://github.com/likec4/likec4/issues/1728)
- relationships not rendered correctly when exporting to PNG ([477cf99](https://github.com/likec4/likec4/commit/477cf992783c99d906ed182d7a3f6a6e88b12907))
- layout editor fails on edge changes ([949fd4c](https://github.com/likec4/likec4/commit/949fd4cd8904cf25f3e11e8cf49f2ef7ec9d151a))

# [1.27.0](https://github.com/likec4/likec4/compare/v1.26.2...v1.27.0) (2025-03-27)

### Features

- Global/View scopes in relationships browser ([#1769](https://github.com/likec4/likec4/issues/1769), closes [#1583](https://github.com/likec4/likec4/issues/1583) [#1732](https://github.com/likec4/likec4/issues/1732))
  ![image](https://github.com/user-attachments/assets/c5595c1f-8087-4375-a0b3-93f2a0a4c498)

- multi-projects in vite plugin ([#1749](https://github.com/likec4/likec4/issues/1749))
  ```jsx
  // where `project-a` and `project-b` are the names of your projects
  import { LikeC4View as ProjectA_LikeC4View } from 'likec4:react/project-a'
  import { LikeC4View as ProjectB_LikeC4View } from 'likec4:react/project-b'

  const example = () => (
    <>
      <ProjectA_LikeC4View viewId="index" />
      <ProjectB_LikeC4View viewId="index" />
    </>
  )
  ```

- Styled-system based on [pandacss](https://panda-css.com/) ([#1726](https://github.com/likec4/likec4/issues/1726))\
  Step closer to Diagram customizations, documentation comes soon

### Bug Fixes

- typo and link, thanks @husa [#1765](https://github.com/likec4/likec4/issues/1765)

## [1.26.2](https://github.com/likec4/likec4/compare/v1.26.1...v1.26.2) (2025-03-17)

### Bug Fixes

- empty sidebar, closes [#1715](https://github.com/likec4/likec4/issues/1715)
- extending a view does not inherit title or description, closes [#1719](https://github.com/likec4/likec4/issues/1719)
- unexpected arrow style derived from model to dynamic view, closes [#1723](https://github.com/likec4/likec4/issues/1723)

## [1.26.1](https://github.com/likec4/likec4/compare/v1.26.0...v1.26.1) (2025-03-11)

### Hot Fix

- **app:** wrong `LikeC4ModelProvider` in generated app ([d09c709](https://github.com/likec4/likec4/commit/d09c7090f09f11adb03815dae3b138499847fb7b))

# [1.26.0](https://github.com/likec4/likec4/compare/v1.25.1...v1.26.0) (2025-03-11)

This release marks a **huge first step** in simplifying LikeC4 integration with any Vite-based application.

### 🚀 Features

- **🔌 Vite Plugin**

  The new Vite plugin allows you to **embed LikeC4 views** directly into your application or documentation website.\
  Configure:

  ```ts
  import react from '@vitejs/plugin-react'
  import { LikeC4VitePlugin } from 'likec4/vite-plugin'
  import { defineConfig } from 'vite'

  export default defineConfig({
    plugins: [
      react(),
      LikeC4VitePlugin({}),
    ],
  })
  ```

  Use:
  ```tsx
  import { LikeC4View } from 'likec4:react'
  import { StrictMode } from 'react'
  import { createRoot } from 'react-dom/client'

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <LikeC4View viewId="index" />
    </StrictMode>,
  )
  ```

  [📖 Read the documentation](https://likec4.dev/tooling/vite-plugin/)

- **📂 Multi-Project Workspaces**

  This release adds multi-project support in both the CLI and VS Code.
  Simply create a likec4.config.json file in a folder, and it will be recognized as a LikeC4 project.

  [📖 Learn more](https://likec4.dev/dsl/projects/)

- **llms.txt support**\
  Thanks to @simonwfarrow for suggesting this in [#1683](https://github.com/likec4/likec4/discussions/1683).
  likec4.dev now provides:
  - [llms.txt](https://likec4.dev/llms.txt)
  - [llms-full.txt](https://likec4.dev/llms-full.txt)

  [Read more about llms.txt](https://llmstxt.org/)

## [1.25.1](https://github.com/likec4/likec4/compare/v1.25.0...v1.25.1) (2025-03-10)

### Improvements

- **diagram:** reduce graphics on panning/zooming only ([fa184a6](https://github.com/likec4/likec4/commit/fa184a666a68f6adf7e3520bea4c0a8522e809d4))

### Bug Fixes

- **lsp:** fixed typo in `likec4-language-server` bin entry

# [1.25.0](https://github.com/likec4/likec4/compare/v1.24.1...v1.25.0) (2025-03-07)

### 🚀 Features

- **Share**\
  You can share your LikeC4 model and diagrams using Playground.\
  This is the first step, and we need your feedback, ideas and [support](https://github.com/sponsors/likec4).

  Example:
  - https://playground.likec4.dev/share/fXFN2k0RiZ/\
    pincode is `1111`

  ![image](https://github.com/user-attachments/assets/6b73633e-a744-49b8-9d1f-965790409b70)

- **Performance**\
  In large diagrams, degradation comes from `dashed`-styled connections.\
  This version introduces a temporary "tradeoff", auto-switching to solid lines in large pannable diagrams (controlled by `reduceGraphics` property, if you use React components).\
  We are looking for better solution.

### Improvements

- **playground:** xyflow catches and prevents keypress`Space`, that breaks monaco ([26223c3](https://github.com/likec4/likec4/commit/26223c37f8dd318130efe39f50ca736d695e0a0b))
- **vscode:** refactor extension with `reactive-vscode` ([#1668](https://github.com/likec4/likec4/issues/1668)) ([0bb02e7](https://github.com/likec4/likec4/commit/0bb02e769c322f34d5460a94ac4880a662001dbf))

## [1.24.1](https://github.com/likec4/likec4/compare/v1.24.0...v1.24.1) (2025-02-27)

### Improvements

- **cli:** added an alias for ignore-layout option, thanks @pavelpykhtin ([#1648](https://github.com/likec4/likec4/issues/1648))), closes [#1638](https://github.com/likec4/likec4/issues/1638)
- **cli:** temprorary enable access to any host (check [#1649](https://github.com/likec4/likec4/issues/1649) for details)

### Bug Fixes

- **diagram:** reduce visuals for large diagrams, closes [#1624](https://github.com/likec4/likec4/issues/1624)

# [1.24.0](https://github.com/likec4/likec4/compare/v1.23.1...v1.24.0) (2025-02-25)

### 🚀 Features

- **`extend` in deployment model**\
  As in the logical model, you can extend deployment nodes:

  ```zig
  // 'deployments/prod.c4'
  deployment {
    environment prod
  }

  // 'deployments/prod/zone-eu.c4'
  deployment {
    extend prod {
      zone eu
    }
  }
  ```
  [Documentation](https://likec4.dev/dsl/deployment/model/#extend-nodes), closes [#1609](https://github.com/likec4/likec4/issues/1609)

### Bug Fixes

- **diagram:** useless search bar in embedded mode, closes [#1642](https://github.com/likec4/likec4/issues/1642)

## [1.23.1](https://github.com/likec4/likec4/compare/v1.23.0...v1.23.1) (2025-02-23)

### Bug Fixes

- **lsp:** do not resolve real filename for symbolic links, thanks @davydkov ([#1635](https://github.com/likec4/likec4/issues/1635)) ([b8536a6](https://github.com/likec4/likec4/commit/b8536a693bd6cb91ad8380f3453a62293bc7019f)), closes [#1620](https://github.com/likec4/likec4/issues/1620)

# [1.23.0](https://github.com/likec4/likec4/compare/v1.22.1...v1.23.0) (2025-02-21)

### Features

- added `details` button to the 'relationship browser' and 'relationship details' overlays, thanks @pavelpykhtin ([#1622](https://github.com/likec4/likec4/issues/1622)) ([ca78487](https://github.com/likec4/likec4/commit/ca784877c066af3355a063b6b9496a1a6c51fa44)), closes [#1452](https://github.com/likec4/likec4/issues/1452)
- CLI and vscode validation command, thanks @pavelpykhtin ([#1613](https://github.com/likec4/likec4/issues/1613)) ([c4a9740](https://github.com/likec4/likec4/commit/c4a9740412883a21d77d1a59ff035c2114397972)), closes [#1464](https://github.com/likec4/likec4/issues/1464)
- detail dialogs do not change current state ([#1633](https://github.com/likec4/likec4/issues/1633)) ([854fcaf](https://github.com/likec4/likec4/commit/854fcaf129ed33621211cc5f78367a7034ef2d06))

### Bug Fixes

- **diagram:** draggable nodes in locked mode ([5cd7422](https://github.com/likec4/likec4/commit/5cd7422282f0721d014a90a50378b86e5895224b))
- **lsp:** path to bundled language-server ([134f100](https://github.com/likec4/likec4/commit/134f100913149a6aecbd170239cd175d1f33b4a1))
- **diagram:** styles of compound node header in light theme, thanks @pavelpykhtin ([#1623](https://github.com/likec4/likec4/issues/1623)) ([f4b157a](https://github.com/likec4/likec4/commit/f4b157a1787e2393ce037ac379edfa844fa2361b)), closes [#1590](https://github.com/likec4/likec4/issues/1590)
- **diagram:** temporary disable `onlyRenderVisibleElements` ([7a8f492](https://github.com/likec4/likec4/commit/7a8f49286283df216f54da57579133c0da5b328b))

## [1.22.1](https://github.com/likec4/likec4/compare/v1.22.0...v1.22.1) (2025-02-13)

### Improvement

- **diagram:** manual layout is locked by default ([a847a28](https://github.com/likec4/likec4/commit/a847a2872602db9c3cefbf0f5435e012813d7e60)), closes [#1518](https://github.com/likec4/likec4/issues/1518)

### Bug Fixes

- **cli:** failing check update command ([a6b9544](https://github.com/likec4/likec4/commit/a6b954484534f23b360212b033c21f278abdbc66))
- **export:** manual layout causes the exported landscape view losing nodes and links, when exporting to .png ([5ebbc03](https://github.com/likec4/likec4/commit/5ebbc03da84c59d62c6ca7c3e7ba65abfbc3bdaf)), closes [#1594](https://github.com/likec4/likec4/issues/1594)

# [1.22.0](https://github.com/likec4/likec4/compare/v1.21.1...v1.22.0) (2025-02-13)

### Features

- **Revamped search**

  <img src="https://github.com/user-attachments/assets/8e6ec03b-7a0f-4089-bc99-1406160985d9" />

  thanks @davydkov, closes [#1553](https://github.com/likec4/likec4/issues/1553)

- **cli:** added an option to set the listen address of serve and preview commands, thanks @pavelpykhtin, ([#1559](https://github.com/likec4/likec4/issues/1559)) ([3522c5d](https://github.com/likec4/likec4/commit/3522c5dc49e6ec16c77ed1c1cca8545eeda0ef9b)), closes [#1526](https://github.com/likec4/likec4/issues/1526)
- **cli:** check for new releases and notify if update available ([#1574](https://github.com/likec4/likec4/issues/1574)) ([d57fc40](https://github.com/likec4/likec4/commit/d57fc4063ca151131a48dced630d7ed5d1b97201)), closes [#1573](https://github.com/likec4/likec4/issues/1573)

### Bug Fixes

- Extended view not generated when using dot (closes [#1582](https://github.com/likec4/likec4/issues/1582))

## [1.21.1](https://github.com/likec4/likec4/compare/v1.21.0...v1.21.1) (2025-02-08)

### Bug Fixes

- **cli**: broken "--use-dot" in 1.21.0 (closes [#1563](https://github.com/likec4/likec4/issues/1563))

# [1.21.0](https://github.com/likec4/likec4/compare/v1.20.3...v1.21.0) (2025-02-07)

### 🚀 Features

- **Various sizes**\
  Change size of the element with new properties: `size`, `padding` and `textSize`

  <img width="806" alt="SCR-20250207-mchv-2" src="https://github.com/user-attachments/assets/bf534b85-7b89-490b-bce1-5982e0388377" />

  [Documentation](https://likec4.dev/dsl/styling/#size) (thanks @davydkov)

- **where in deployment views**\
  Support `where` in deployment views predicates.\
  thanks @pavelpykhtin, [#1442](https://github.com/likec4/likec4/issues/1442)

- **Extending element tags**\
  Extend element with additional tags, links and metadata:
  ```zig
  model {
    extend cloud {
      // Add tags
      #additional-tag, #another-tag

      // Add metadata
      metadata {
        prop1 'value1'
      }

      // Add links
      link ../src/index.ts#L1-L10
    }
  }
  ```
  thanks @davydkov, [#1557](https://github.com/likec4/likec4/issues/1557) closes [#666](https://github.com/likec4/likec4/issues/666)

- **lsp:** semantic tokens for global styles, predicates and groups (thanks @pavelpykhtin, closes [#1182](https://github.com/likec4/likec4/issues/1182))

### Bug Fixes

- **diagram:** compound nodes miss icons (thanks @pavelpykhtin, [#1550](https://github.com/likec4/likec4/issues/1550)) ([214c951](https://github.com/likec4/likec4/commit/214c95106e03d266d02c9b529fbf666f36969716)), closes [#1482](https://github.com/likec4/likec4/issues/1482)
- **diagram:** nonresponsive UI after navigation in RelationshipBrowser (thanks @davydkov, [a4db769](https://github.com/likec4/likec4/commit/a4db76980020682d2c96d61dbef0a4a653e9b006))

## [1.20.3](https://github.com/likec4/likec4/compare/v1.20.2...v1.20.3) (2025-02-06)

### Improvements

- **cli:** Add --output-single-file flag to build give self-contained HTML file (thanks @rnwood, [#1510](https://github.com/likec4/likec4/issues/1510))
- **diagram:** Added go-to-source button to nodes inside relationship browser (thanks @pavelpykhtin, [#1485](https://github.com/likec4/likec4/issues/1485))

### Bug Fixes

- **diagram:** boundaries of a parent node calculated incorrectly on manual layout (thanks @pavelpykhtin, closes [#1516](https://github.com/likec4/likec4/issues/1516))
- **layout:** nesting of the groups on 3+ level (thanks @pavelpykhtin, closes [#1519](https://github.com/likec4/likec4/issues/1519))
- **diagram:** `n.incoming().flatMap is not a function` in safari (thanks @davydkov, [afd6293](https://github.com/likec4/likec4/commit/afd6293e6cf4039b4fa238158e33764d6970e4da))
- **layout:** dont use `pack` in graphviz (thanks @davydkov, [#1512](https://github.com/likec4/likec4/issues/1512))

### New Contributors

@rnwood made their first contribution in [#1510](https://github.com/likec4/likec4/issues/1510)

## [1.20.2](https://github.com/likec4/likec4/compare/v1.20.1...v1.20.2) (2025-02-01)

### Improvements

- `multiple` style option (thanks @davydkov, [#1478](https://github.com/likec4/likec4/issues/1478)) ([5beae43](https://github.com/likec4/likec4/commit/5beae43be4bdc2f4001bb2c18fe5e5f525c8cf4d))

  <img width="400" alt="SCR-20250201-ozip" src="https://github.com/user-attachments/assets/b103ae95-f5ac-4d91-8e58-c388e3426ba0" />

- **lsp:** format deployment and global predicates syntax (thanks @pavelpykhtin, [#1484](https://github.com/likec4/likec4/issues/1484)) ([0d0d5ba](https://github.com/likec4/likec4/commit/0d0d5badc91f6ab62512bdc0b052d8ef5dee0fbe))
- **lsp:** `likec4-language-server` as standalone server ([#1501](https://github.com/likec4/likec4/issues/1501)) ([3f5d053](https://github.com/likec4/likec4/commit/3f5d0539a48131e9e7b9c36ea68b0b6105dfb482))
- **diagram:** animations in RelationshipsBrowser
- **diagrams:** hide buttons and edge labels if zoom too small ([e67e2fe](https://github.com/likec4/likec4/commit/e67e2fe8c8564074a367e3d47288f45c550d31c5))
- **diagrams:** render only visible elements if total number of nodes is more than 75 ([4d6ac08](https://github.com/likec4/likec4/commit/4d6ac0862481126fd96fa587ca12cbbe45b20354))

### Bug Fixes

- **playground:** mantine provider should stay in the root of the app ([19aeb57](https://github.com/likec4/likec4/commit/19aeb5740733e4dcb0232d945ce527021f89085d))

## [1.20.1](https://github.com/likec4/likec4/compare/v1.20.0...v1.20.1) (2025-01-27)

### Bug Fixes

- **vscode:** broken layout in previews (thanks @pavelpykhtin, [#1472](https://github.com/likec4/likec4/issues/1472)) ([e50cf63](https://github.com/likec4/likec4/commit/e50cf63a69732a8e30796dd9830f3efc507e1543)), closes [#1471](https://github.com/likec4/likec4/issues/1471)

# [1.20.0](https://github.com/likec4/likec4/compare/v1.19.2...v1.20.0) (2025-01-27)

### 🚀 Features

- **Filter relationships by tag or kind of its endpoints**

  ```zig
  include
    // only relationships outgoing from elements with with tag #next
    cloud.* -> amazon.*
      where source.tag is #next,

    // only incoming relations of elements with kind microservice
    -> *
      where target.kind is microservice
  ```

  [Documentation](https://likec4.dev/dsl/views/#filter) (thanks @pavelpykhtin)

- **Refreshed UI and more customization options for React components**

  ![image](https://github.com/user-attachments/assets/ca8bbb0f-aa14-4606-906f-4c26e6d82101)

  More options available - [LikeC4ViewProps](https://github.com/likec4/likec4/blob/main/packages/likec4/app/react/components/LikeC4View.props.ts)

> [!WARNING]\
> Diagrams migrated to React 19, you may get dependency resolution issues

### Bug Fixes

- **diagram:** added key prop for action bar content (thanks @pavelpykhtin, [#1443](https://github.com/likec4/likec4/issues/1443)) ([3d9e7f8](https://github.com/likec4/likec4/commit/3d9e7f8e62439da015fc65549b8836940cdbb465)), closes [#1424](https://github.com/likec4/likec4/issues/1424)
- **diagram:** adjusted label and endpoint position of relationships on manual layout (thanks @pavelpykhtin, [#1445](https://github.com/likec4/likec4/issues/1445)) ([629271e](https://github.com/likec4/likec4/commit/629271ee99b6a76aa4e1764b558632d802b9921c)), closes [#1322](https://github.com/likec4/likec4/issues/1322)
- **diagram:** for '<iterator object>.<array function> is not a function' (thanks @pavelpykhtin, [#1463](https://github.com/likec4/likec4/issues/1463)) ([e141586](https://github.com/likec4/likec4/commit/e14158681853aedb50b272c64532fe650f493500)), closes [#1425](https://github.com/likec4/likec4/issues/1425)
- **diagram:** hide element toolbar when more then one element selected (thanks @pavelpykhtin, [#1446](https://github.com/likec4/likec4/issues/1446)) ([56acca0](https://github.com/likec4/likec4/commit/56acca0478724d6becf4a66a3fe395142cb4e7be)), closes [#1422](https://github.com/likec4/likec4/issues/1422)
- **diagram:** incorrect merge of relation labels (thanks @davydkov, [#1435](https://github.com/likec4/likec4/issues/1435)) ([a7b4120](https://github.com/likec4/likec4/commit/a7b4120cdd4c9545521cbc203a60c3e5ce84aea2))
- **diagram:** overlay transparency in FF (thanks @pavelpykhtin, [#1462](https://github.com/likec4/likec4/issues/1462)) ([f59308f](https://github.com/likec4/likec4/commit/f59308f02ef7e0ba4684fd30e0655aff41e2dd5c)), closes [#1420](https://github.com/likec4/likec4/issues/1420)
- **diagram:** incorrect merge of relation labels (thanks @davydkov, [#1435](https://github.com/likec4/likec4/issues/1435)) ([a7b4120](https://github.com/likec4/likec4/commit/a7b4120cdd4c9545521cbc203a60c3e5ce84aea2))
- **diagram:** Icon does not render in 'Browse relationships' view (thanks @davydkov, closes [#1219](https://github.com/likec4/likec4/issues/1219))

## [1.19.2](https://github.com/likec4/likec4/compare/v1.19.1...v1.19.2) (2025-01-06)

### Bug Fixes

- **vscode:** disable dynamic import in vscode extension (closes [#1415](https://github.com/likec4/likec4/issues/1415))

## [1.19.1](https://github.com/likec4/likec4/compare/v1.19.0...v1.19.1) (2025-01-03)

### Fixes

- **likec4**: change `package.json` custom condition to `sources` (closes [#1405](https://github.com/likec4/likec4/issues/1405))
- **vscode**: add error handling and logging in documentation provider
- **vscode:** do not report handled errors to telemetry ([1b16c42](https://github.com/likec4/likec4/commit/1b16c42740f2b8aea7a1b1fa6f197d65008f3886))

# [1.19.0](https://github.com/likec4/likec4/compare/v1.18.0...v1.19.0) (2025-01-01)

### 🎄 New Years improvements 🎄

This release introduces significant improvements in the computation of view predicates.\
These improvements may lead to changes in the final layout, as the order of included elements is now strictly adhered to.

- **fix:** error generating png behind proxy [#1374](https://github.com/likec4/likec4/issues/1374)
- **fix:** graphviz memory seg fault for deployment views ([c067973](https://github.com/likec4/likec4/commit/c067973b54b399e56174a40c57d8130d822e545c))
- **fix:** node toolbar is not displayed in the editor ([dc9ebac](https://github.com/likec4/likec4/commit/dc9ebace92643b582b47de66deee4eead51d21ac))
- **fix:** parent-relations can't contain comments (thanks @davydkov, closes [#911](https://github.com/likec4/likec4/issues/911))
- **fix:** relation being yielded twice (thanks @pavelpykhtin, [#1364](https://github.com/likec4/likec4/issues/1364)) ([#1384](https://github.com/likec4/likec4/issues/1384)) ([bd0bc03](https://github.com/likec4/likec4/commit/bd0bc0303209ea069821d4a9debb193fd958b8aa))
- **fix:** reset connection points on self-referencing relations (thanks @pavelpykhtin, [#1383](https://github.com/likec4/likec4/issues/1383)) ([c3c57ab](https://github.com/likec4/likec4/commit/c3c57abf1960395841433bb64943e2ef46114145))
- **vscode:** extension breaks on bad symbolic links ([ce22e3e](https://github.com/likec4/likec4/commit/ce22e3ed62034c035dbf19f19a3fe0fe38cb5347)), closes [#1321](https://github.com/likec4/likec4/issues/1321)
- **vscode:** invalid usage of performance marks [#1350](https://github.com/likec4/likec4/issues/1350) ([#1359](https://github.com/likec4/likec4/issues/1359)) ([826fb6f](https://github.com/likec4/likec4/commit/826fb6f1d64c342c46d51816a0c48be8caeaa093))
- **vscode:** downgrade vscode and @types/vscode dependencies to version 1.84.0 for stackblitz compatibility ([e955761](https://github.com/likec4/likec4/commit/e955761a597651fc3533f629059f1450a9a51ac8))
- **fix:** unresolved parent in model ([25a3774](https://github.com/likec4/likec4/commit/25a37749ffd59eed2610107e08682f1986797d51))

# [1.18.0](https://github.com/likec4/likec4/compare/v1.17.1...v1.18.0) (2024-12-12)

### 🚀 Features

- **Deployment Model**\
  One of the most highly requested additions to our project!
  This feature introduces a physical model with its own structure and elements, referencing the logical model while inheriting its relationships.

  ![SCR-20241212-posb](https://github.com/user-attachments/assets/1db429ae-14c0-4f66-9fc1-294c7b6fc6c5)

  The syntax and approach remain consistent with existing ones.\
  This is just the first step, and we would love your feedback!\
  [Documentation](https://likec4.dev/dsl/deployment/model/) and [RFC](https://github.com/likec4/likec4/discussions/1269)

- **Include all descendants**\
  New predicate selector `.**` lets you include all descendants, making it especially useful for deployment views.\
  Thanks to @Cyclonit for contributing! 🎉 [#1310](https://github.com/likec4/likec4/issues/1310), closes [#1259](https://github.com/likec4/likec4/issues/1259)

- **Typesafe LikeC4 model**\
  Generate TypeScript code from your model, complete with type definitions for elements and views. Enjoy code completion and type checks in every React hook or API call!

  ![SCR-20241212-posb](https://github.com/user-attachments/assets/c6c4196d-43ae-4194-b947-45e9685a0a71)

  📖 Documentation is currently in progress. Stay tuned!

- **UI improvements**

  - Added descriptions and links to the relationship context menu.\
    Thanks to @pavelpykhtin! [#1307](https://github.com/likec4/likec4/issues/1307)

  - Now supports carriage returns in titles.\
    Thanks, @davydkov! Closes [#1324](https://github.com/likec4/likec4/issues/1324)

## [1.17.1](https://github.com/likec4/likec4/compare/v1.17.0...v1.17.1) (2024-11-28)

### Improvements

- **diagrams:** smart Layout commands (thanks @pavelpykhtin, [#1238](https://github.com/likec4/likec4/issues/1238))
- **diagrams:** diagram search (thanks @pavelpykhtin, [#1244](https://github.com/likec4/likec4/issues/1244))
- **diagrams:** highlight in Diagram Search (thanks @Cyclonit, [#1251](https://github.com/likec4/likec4/issues/1251))
- **diagrams:** button to open relationships overlay (thanks @pavelpykhtin, [#1242](https://github.com/likec4/likec4/issues/1242))

### Bug Fixes

- **export:** enhance PNG export with viewport sizing and HTTPS error handling (thanks @davydkov)
- **diagrams:** style properties being ignored for dynamic relationships (thanks @pavelpykhtin, [#1280](https://github.com/likec4/likec4/issues/1280))
- **diagrams:** styles for webcomponent (thanks @pavelpykhtin, [#1297](https://github.com/likec4/likec4/issues/1297))

# [1.17.0](https://github.com/likec4/likec4/compare/v1.16.0...v1.17.0) (2024-11-15)

### 🚀 Features

- **Element details**\
  Notation, full description, links, metatdata, tags, relationships (global/view scopes), other views...\
  Disabled by default in React components (to turn on use `enableElementDetails`)

  https://github.com/user-attachments/assets/52966fab-9662-4132-974b-2c68a6a879cd

- Render icon on containers (thanks @davydkov, closes [#1195](https://github.com/likec4/likec4/issues/1195))
- Disable icon with `none` (thanks @davydkov, closes [#1026](https://github.com/likec4/likec4/issues/1026))
- Traverse symlinks in the workspace (thanks @hubertmis, [#1213](https://github.com/likec4/likec4/issues/1213))

### Bug Fixes

- **diagram:** do not render long description texts (thanks @davydkov, closes [#1227](https://github.com/likec4/likec4/issues/1227))

# [1.16.0](https://github.com/likec4/likec4/compare/v1.15.1...v1.16.0) (2024-11-04)

### 🚀 Features

- Global predicates (thanks @hubertmis, [#1173](https://github.com/likec4/likec4/issues/1173))

  ```zig
  global {
    predicateGroup new_cloud_service {
      include cloud.*
        where kind is microservice
      exclude *
        where tag is #deprecated
    }
  }
  views {
    view of newServices {
      include *
      global predicate new_cloud_service
    }
    view of newBackendServices {
      include *
      global predicate new_cloud_service
    }
  }
  ```

### Bug Fixes

- relation excluded but edge is not updated (thanks @pavelpykhtin, closes [#1193](https://github.com/likec4/likec4/issues/1193))

## [1.15.1](https://github.com/likec4/likec4/compare/v1.15.0...v1.15.1) (2024-10-30)

### Fixes and improvements

- apply global styles in all building scenarios (thanks @hubertmis, closes [#1180](https://github.com/likec4/likec4/issues/1180))
- `where` predicate on apply custom properties to relation (thanks @pavelpykhtin, closes [#1176](https://github.com/likec4/likec4/issues/1176))
- formatter support for groups and global styles (thanks @pavelpykhtin, [#1177](https://github.com/likec4/likec4/issues/1177))

# [1.15.0](https://github.com/likec4/likec4/compare/v1.14.0...v1.15.0) (2024-10-26)

### 🚀 Features

- **Style groups:**\
  Global styles can be grouped and applied together:
  ```zig
  global {
    // Define style group
    styleGroup common_styles {
      style * {
        color muted
        opacity 10%
      }
      style singlePageApplication, mobileApp {
        color secondary
      }
    }
  }

  views {
    view mobileApp of mobileApplication {
      include *

      // Apply common styles
      global style common_styles
    }
  }
  ```
  Also, global styles and groups can be referenced in `views {}` blocks (local styles) and applied to all views in a block.\
  [Documentation](https://likec4.dev/dsl/views/#shared-style-groups) (thanks @hubertmis, [#1143](https://github.com/likec4/likec4/issues/1143), [#1161](https://github.com/likec4/likec4/issues/1161))

- **Adhoc `group` elements**
  ```zig
  view {
    group 'Third-parties' {
      group 'Integrations' {
        group 'Analytics' {
          include * where tag is #analytics
        }
        group 'Marketing' {
          include * where tag is #marketing
        }
      }
      group 'Monitoring' {
        include * where tag is #marketing
      }
    }
  }
  ```
  [Documentation](https://likec4.dev/dsl/views/#groups) (thanks @davydkov, [#1140](https://github.com/likec4/likec4/issues/1140))

### Fixes and improvements

- **diagram**: bundled icons vary in color scheme (thanks @pavelpykhtin, [#1149](https://github.com/likec4/likec4/issues/1149), closes [#1097](https://github.com/likec4/likec4/issues/1097))
- **diagram:** control points are not draggable under the edge label (thanks @pavelpykhtin, [#1104](https://github.com/likec4/likec4/issues/1104))
- **lsp:** style for relationship predicates `where` together `with`, not work style on (thanks @pavelpykhtin, [#1147](https://github.com/likec4/likec4/issues/1147) closes [#1144](https://github.com/likec4/likec4/issues/1144))
- **react:** react component filter stopped working (thanks @davydkov, closes [#1145](https://github.com/likec4/likec4/issues/1145)
- **vscode:** enhance style completion snippets (thanks @davydkov)

# [1.14.0](https://github.com/likec4/likec4/compare/v1.13.0...v1.14.0) (2024-10-20)

### 🚀 Features

- **View relationship decomposition**:\
  Relationship `Cloud -> Amazon` from [examples](https://github.com/likec4/likec4/tree/main/examples/diagrams-dev/likec4):

  ![SCR-20241020-dgyj](https://github.com/user-attachments/assets/3983d564-bc7a-4f98-9509-5788064ce7cb)

- **Global styles:**\
  Shared global styles
  ```zig
  global {
    style mute_all * {
      color muted
      opacity 10%
    }
  }

  views {
    view of app {  
      global style mute_all
      style cloud.* {
        color green
      }
    }  
  }
  ```
  [Documentation](https://likec4.dev/dsl/views/#shared-global-styles) (thanks @hubertmis, closes [#1058](https://github.com/likec4/likec4/issues/1058))

- **Build with `--base './'`**:\
  Allows to build a relocatable website (thanks @rumpelrausch, closes [#1111](https://github.com/likec4/likec4/issues/1111))

### Bug Fixes

- **diagram:** edges with no nearby nodes are not visible in the canvas (thanks @davydkov, closes [#1109](https://github.com/likec4/likec4/issues/1109))

# [1.13.0](https://github.com/likec4/likec4/compare/v1.12.2...v1.13.0) (2024-10-18)

### 🚀 Features

- **Browse relationships**

  ![SCR-20241018-didx](https://github.com/user-attachments/assets/6565e3da-3f9e-4991-8d2c-e28b88c94375)

  Disabled by default in generated components, to enable:
  ```tsx
  import { LikeC4View } from './likec4.generated'

  <LikeC4View
    viewId="index"
    enableRelationshipsBrowser
  />
  ```
  Share your feedback in our [Discussions](https://github.com/likec4/likec4/discussions)

- **Local styles:**\
  Shared styles in views block (thanks @hubertmis, [#1113](https://github.com/likec4/likec4/pull/1113))

  ```zig
  views {
    // apply to all views in this views block
    style * {
      color muted
      opacity 10%
    }

    view apiApp of internetBankingSystem.apiApplication {
      include *
    }

    view mobileApp of internetBankingSystem.mobileApplication {
      include *
    }
  }
  ```
  [Documentation](https://likec4.dev/dsl/views/#shared-local-styles)

- **Alignment tools:**\
  Implemented alignment tools for manual layouting (thanks @pavelpykhtin, [#1099](https://github.com/likec4/likec4/issues/1099))

  ![alignment-tools](https://github.com/user-attachments/assets/9d6e5b1b-e2af-4cce-bac5-b0a3a1dfc73b)

### Bug Fixes

- **react:** `crow` arrow type (thanks @pavelpykhtin, [#1092](https://github.com/likec4/likec4/issues/1092))
- **react:** `controls` property to show/hide top left panel ([b36880f](https://github.com/likec4/likec4/commit/b36880f7797e011eec54760a88e3190237140c45))
- **react:** `styleNonce` property for ReactLikeC4 ([0c78314](https://github.com/likec4/likec4/commit/0c7831419034c8a9a47dc7ded597270987f81b06))
- **react:** Text colors / backdrop not updated until page refresh when toggling between light and dark mode [#1098](https://github.com/likec4/likec4/issues/1098) ([6bb6cf3](https://github.com/likec4/likec4/commit/6bb6cf384efbacc0d98951a7e1f915147e7eb4a0))
- **vscode:** autocompletion of "specification", "views" and "model" broken (closes [#1102](https://github.com/likec4/likec4/issues/1102))

## [1.12.2](https://github.com/likec4/likec4/compare/v1.12.1...v1.12.2) (2024-10-10)

### Improvements

- **vscode:** transparent layout spacing panel for a clearer preview of changes

### Bug Fixes

- unable to open diagram from Sidebar (thanks @davydkov, closes [#1091](https://github.com/likec4/likec4/issues/1091))

## [1.12.1](https://github.com/likec4/likec4/compare/v1.12.0...v1.12.1) (2024-10-10)

### Improvements

- **preview:** change grouping in sidebar
- **react:** change layout spacings from the UI
- **react:** toolbar to change styles (instead of panel)

### Bug Fixes

- **vscode:** nonce parameter for marking dynamic styles inserted by components (thanks @pavelpykhtin, [#1065](https://github.com/likec4/likec4/issues/1065) ([89be0f1](https://github.com/likec4/likec4/commit/89be0f12e4c0b5bab0e56dc7bf624e928768d16a))
- **react:** react component open full-screen mode (thanks @davydkov, [4cd1464](https://github.com/likec4/likec4/commit/4cd1464b7f861a9520f05fd8616cfd6aee141fa7)), closes [#1055](https://github.com/likec4/likec4/issues/1055)
- **vscode:** space being added/removed before colon (thanks @pavelpykhtin, [#1074](https://github.com/likec4/likec4/issues/1074)) ([fd3624c](https://github.com/likec4/likec4/commit/fd3624c74be1ec71253c48f110934c7b236dc313))

# [1.12.0](https://github.com/likec4/likec4/compare/v1.11.0...v1.12.0) (2024-10-07)

### 🚀 Features

- **dsl:** params to adjust autolayout (thanks @pavelpykhtin, [#1053](https://github.com/likec4/likec4/issues/1053))

  ```zig
  view {
    include *
    autoLayout LeftRight 120 110
  }
  ```
  [Documentation](https://likec4.dev/dsl/views/#auto-layout)

- **dsl:** add Azure iconset (thanks @msisolak [#1040](https://github.com/likec4/likec4/pull/1040))
- publish extension to Open VSX (thanks @davydkov, [#908](https://github.com/likec4/likec4/issues/908))

### Bug Fixes

- **diagram:** unable to drag multiple nodes (thanks @pavelpykhtin, [#1043](https://github.com/likec4/likec4/issues/1043))
- **diagram:** long node names overflow in node options panel (thanks @pavelpykhtin)
- **diagram:** deleted control point being reverted on mouse up (thanks @pavelpykhtin, [#1044](https://github.com/likec4/likec4/pull/1044) )
- **vscode**: extra space in dynamic step (thanks @pavelpykhtin, [#1056](https://github.com/likec4/likec4/issues/1056))
- **app:** configure kroki url with `VITE_KROKI_D2_SVG_URL` (thanks @davydkov, [#1060](https://github.com/likec4/likec4/issues/1060))
- **deps:** upgrade playwright to 1.47.2 ([73758c6](https://github.com/likec4/likec4/commit/73758c69825642bc62eb15e33e428352f5116cee))
- **vscode:** `--enable-source-maps` in node extension ([eef8153](https://github.com/likec4/likec4/commit/eef8153462007c8249e70dc289eef9993080a730))

# [1.11.0](https://github.com/likec4/likec4/compare/v1.10.1...v1.11.0) (2024-09-24)

### 🚀 Features

- **Relationship details**

  On hover displays direct relationships and resolved from nested. If relationship has `navigateTo` - displays navigation link

  <img width="681" alt="SCR-20240924-uhpz" src="https://github.com/user-attachments/assets/de90231d-2eaa-4b20-b508-f3f72e420d24">

  To disable - set `showRelationshipDetails={false}` in react component

- **Improved layout editing**

  Thanks to @pavelpykhtin, now it is possible add control points with right click, or reset all control points\
  Example here [#1013](https://github.com/likec4/likec4/pull/1013)

- **New API `LikeC4Model.Layouted`**

  Difference between `LikeC4Model.Computed` and `LikeC4Model.Layouted` - is that second one also includes layout data (dimensions, positions), that is needed for rendering

  ```ts
  import { LikeC4 } from 'likec4'

  const likec4 = await LikeC4.fromWorkspace()

  // Sync and fast
  const model = likec4.computedModel()
  model
    .element('cloud.backend.api')
    .incoming() // relationships incoming to the element
    .filter(r => r.tags.includes('http')) // filter by tags
    .map(r => r.source) // get source elements

  // Async, includes layout data (dimensions, positions...)
  const diagram = await likec4.layoutedModel().view('index')
  ```

  Generated React component also exports instance of `LikeC4Model.Layouted`, and hooks to use inside your app.

## [1.10.1](https://github.com/likec4/likec4/compare/v1.10.0...v1.10.1) (2024-09-17)

### Bug Fixes

- **dsl:** derived connection from multiple relationships with same endpoints always picks the last relationship ([12b1899](https://github.com/likec4/likec4/commit/12b1899a21e587f2d41ecec48fb535b8b45fcd69)), closes [#990](https://github.com/likec4/likec4/issues/990)
- **vscode:** preview does not work in remote workspaces ([90e4725](https://github.com/likec4/likec4/commit/90e4725231ec011b88919d70e38311694f1581c1)), closes [#1004](https://github.com/likec4/likec4/issues/1004)
- **react:** edge changes being reverted on mouse up (thanks @pavelpykhtin, [#1008](https://github.com/likec4/likec4/issues/1008))
- **vscode:** space being inserted into relation's source (thanks @pavelpykhtin, [#1001](https://github.com/likec4/likec4/issues/1001))

# [1.10.0](https://github.com/likec4/likec4/compare/v1.9.0...v1.10.0) (2024-09-12)

### 🚀 Features

- **Parallel** steps and **notes** in dynamic views

  <img width="661" alt="image" src="https://github.com/user-attachments/assets/8454d296-6ffe-4ea2-a9d8-0d72aff70105">
  [Playground example](https://playground.likec4.dev/w/dynamic/)

- **Navigation** for relationships (zoom-in to dynamic views)

  ```zig
  model {
    webApp -> backend.api {
      title 'requests data for the dashboard'
      navigateTo dashboardRequestFlow
    }  
  }
  ```
  [Documentation](https://likec4.dev/dsl/relationships/#navigate-to)

- **Code Formatter** in VSCode Extension (thanks @pavelpykhtin, to [#979](https://github.com/likec4/likec4/issues/979))

- New component `ReactLikeC4`
  Low-level component with more control and event listeners.

  ```tsx
  const App = () => {
    return (
      <div>
        <ReactLikeC4
          viewId="index"
          pannable={false}
          zoomable
          keepAspectRatio={false}
          showElementLinks={false}
          showDiagramTitle={false}
          onNodeClick={...}
        />
      </div>
    )
  }
  ```
  [Documentation](https://likec4.dev/tooling/codegen/#reactlikec4)

### Bug Fixes

- relative links are translated into undeployable `file://` (@davydkov [#982](https://github.com/likec4/likec4/issues/982)) ([7b0ea80](https://github.com/likec4/likec4/commit/7b0ea800ad56307d85b2d5d36d177a19280e2e6c)), closes [#978](https://github.com/likec4/likec4/issues/978)

# [1.9.0](https://github.com/likec4/likec4/compare/v1.8.1...v1.9.0) (2024-09-07)

### 🚀 Features

- **LikeC4 Model API**
  Access and traverse your architecture model programmatically using the LikeC4 Model API.
  ```ts
  import { LikeC4 } from 'likec4'

  const likec4 = await LikeC4.fromWorkspace(`....`)

  // Validation errors
  console.log(likec4.getErrors())

  // Traverse the model
  const model = likec4.model()
  model
    .element('cloud.backend.api')
    .incoming() // relationships incoming to the element
    .filter(r => r.tags.includes('http')) // filter by tags
    .map(r => r.source) // get source elements

  // Layouted views
  const diagrams = await likec4.diagrams()
  ```

  [Documentation](https://likec4.dev/tooling/model-api/)

- **Custom colors**
  ```zig
  specification {
    color custom #6BD731

    element customer {
      notation "Person, Customer"
      style {
        shape person
        color custom
      }
    }
  }
  ```
  Thanks to [@pavelpykhtin](https://github.com/pavelpykhtin), resolves [#916](https://github.com/likec4/likec4/issues/916)

### Bug Fixes

- **vite-plugin:** fail-safe `virtual:likec4/overview-graph` ([ed85e5f](https://github.com/likec4/likec4/commit/ed85e5f495db7907854e9c7590535eefed234be0)), closes [#959](https://github.com/likec4/likec4/issues/959)

## [1.8.1](https://github.com/likec4/likec4/compare/v1.8.0...v1.8.1) (2024-08-30)

### Bug Fixes

- **dsl:** warn message about ambiguous alternatives

### Improvements

- **dsl:** allow `this` and `it` as target
  ```zig
  model {
    frontend = component  {
      customer -> it 'opens in browser'
    }
  }
  ```

# [1.8.0](https://github.com/likec4/likec4/compare/v1.7.4...v1.8.0) (2024-08-27)

### 🚀 Features

- View notations

  ```zig
  specification {

    element customer {
      notation "Person, Customer"
      style {
        shape person
        color green
      }
    }

    element staff {
      notation "Person, Staff"
      style {
        shape person
      }
    }
  }
  ```

  [Documentation](https://likec4.dev/dsl/notations/)

  <img width="436" alt="SCR-20240827-nhav" src="https://github.com/user-attachments/assets/bcc151e2-6c31-4b72-8651-a39ba79351d0">

- `technology` for relationships (Thanks to [@pavelpykhtin](https://github.com/pavelpykhtin), resolves [#576](https://github.com/likec4/likec4/issues/576))
- `title` for links (Thanks to [@pavelpykhtin](https://github.com/pavelpykhtin), resolves [#871](https://github.com/likec4/likec4/issues/871))
- `metadata` in DSL (Thanks to [@pavelpykhtin](https://github.com/pavelpykhtin))
- [experimental] overview all views with `use-overview` flag in cli

## [1.7.4](https://github.com/likec4/likec4/compare/v1.7.3...v1.7.4) (2024-08-17)

### Bug Fixes

- broken export to png
- add downloadedRef to track if download has already occurred
- compact diagram title panel and zoom out on double click

## [1.7.3](https://github.com/likec4/likec4/compare/v1.7.2...v1.7.3) (2024-08-16)

### Improvements

- **dsl:** hiding relationship titles in views (closes [#910](https://github.com/likec4/likec4/issues/910))
- **react:** `where` filter on react components (closes [#872](https://github.com/likec4/likec4/issues/872), [documentation](https://likec4.dev/tooling/codegen/#filter))

  ```jsx
  // Display elements and relationships where:
  // - tag is not 'legacy'
  // - and
  // - tag is 'v1' or 'v2'
  <LikeC4View
    viewId="index"
    where={{
      and: [
        { tag: { neq: 'legacy' } },
        {
          or: [
            { tag: { eq: 'v1' } },
            { tag: { eq: 'v2' } },
          ],
        },
      ],
    }} />
  ```
- **react:** export to png in new tab ([198d79e](https://github.com/likec4/likec4/commit/198d79e19d99a8e68393dad76ee6f670e44e491e))
- **cli:** export png to flat directory ([bcd23dd](https://github.com/likec4/likec4/commit/bcd23ddf46359a354d262c1adf47b60fd46bde61))
- **cli:** warn layout drifts ([49c1100](https://github.com/likec4/likec4/commit/49c1100fa09d15a10913e76f41f8d83730515577))

## [1.7.2](https://github.com/likec4/likec4/compare/v1.7.1...v1.7.2) (2024-08-10)

### Bug Fixes

- **vscode:** regression with preview panel ([ba61a7b](https://github.com/likec4/likec4/commit/ba61a7b7064150d3bc3ed69444b201991a9bfa84))

## [1.7.1](https://github.com/likec4/likec4/compare/v1.7.0...v1.7.1) (2024-08-10)

### Bug Fixes

- **cli:** regression on `build` command ([5ebb251](https://github.com/likec4/likec4/commit/5ebb251d76ff4a68c200d91f9bde4b2d8f11a6fa))

# [1.7.0](https://github.com/likec4/likec4/compare/v1.6.1...v1.7.0) (2024-08-10)

### 🚀 Features

- `where` in predicates

  ```zig
  // include only microservices from nested
  include cloud.*
    where kind is microservice

  // only microservices and not deprecated
  include cloud.*
    where
       kind == microservice and // possible to use 'is' or '=='
       tag != #deprecated       // possible to use 'is not' or '!='

  // Use logical operators
  include cloud.*
    where
       not (kind is microservice or kind is webapp)
       and tag is not #legacy
       and (tag is #v1 or tag is #v2)
  ```

  This also applies to relationship predicates (Resolves [#593](https://github.com/likec4/likec4/issues/593))

  ```zig
  include
    // only relationships with tag #messaging
    cloud.* <-> amazon.*
      where tag is #messaging,

    // only incoming http-requests
    -> backend
      where kind is http-request
  ```

  [Documentation](https://likec4.dev/dsl/views/#filter)

### Improvements

- activate dynamic walkthrough on edge double click
- improve manual layouts
- add `description` and `technology` to relationship (not yet rendered)
- allow wildcard predicate together with `with`

## [1.6.1](https://github.com/likec4/likec4/compare/v1.6.0...v1.6.1) (2024-07-24)

### Bug Fixes

- **cli:** vite error on build with v1.6.0 ([#860](https://github.com/likec4/likec4/issues/860))
- **deps:** update dependency playwright to v1.45.2 ([#783](https://github.com/likec4/likec4/issues/783)) ([73ddd69](https://github.com/likec4/likec4/commit/73ddd69d968a48d77688daaf81e975beba9642a3))

# [1.6.0](https://github.com/likec4/likec4/compare/v1.5.0...v1.6.0) (2024-07-20)

### Features

- Bundled icons

  ```zig
  model {
    fn = service 'Lambda Function' {
      icon aws:lambda
    }
    k8s = service 'K8s Service' {
      icon gcp:google-kubernetes-engine
    }
    pg = storage 'PostgreSQL' {
      icon tech:postgresql
    }
  }
  ```

  <img width="733" alt="Screenshot 2024-07-20 at 14 29 03" src="https://github.com/user-attachments/assets/7314ee25-cbea-4b3e-9293-f0db891cd69b">

  Besides, icon can be just an element property, skipping `style` block

- Improved code completion in view predicates

# [1.5.0](https://github.com/likec4/likec4/compare/v1.4.0...v1.5.0) (2024-07-12)

### Features

- Customize relationships per view

  ```zig
  include
    // Include elements if they have any relationships
    // and customize these relationships
    cloud.* <-> amazon.* with {
      color red
      line solid
    },
    // or only directed 
    customer -> cloud.*  with {
      // Override label
      title 'Customer uses cloud'
    }
  ```

### Bug Fixes and Improvements

- **diagram:** increased labels font size for better readability ([f31dc2f](https://github.com/likec4/likec4/commit/f31dc2f562bf3d58fc3249df93885e1111777500))
- **diagram:** add css autoprefixer and inject xystore to diagram store ([a15644b](https://github.com/likec4/likec4/commit/a15644b4967c52d27a358dc49125777fe8dd988a))
- **diagram:** arrow types ([86eca4c](https://github.com/likec4/likec4/commit/86eca4cfb950e42324d629a485f558d78084c647)), closes [#755](https://github.com/likec4/likec4/issues/755)
- **diagram:** compound node draggable by title ([9c3ff1f](https://github.com/likec4/likec4/commit/9c3ff1fe9ec3f42e82f43d585e9632c267607530))
- **diagram:** edge rendering ([dbd5a65](https://github.com/likec4/likec4/commit/dbd5a657c502e816611cf73dbaf58bfb21faf209))
- **diagram:** improve edge rendering and label bbox ([a8f8d17](https://github.com/likec4/likec4/commit/a8f8d17cbcea0efb6fbb0b137f1efd7d64bd55a3))
- **edge:** remove control point on dbl click ([831077b](https://github.com/likec4/likec4/commit/831077bf2dee65c95d5600e01c9f9cd7c50d036e))
- **layout:** single relashionships ([ebeaeef](https://github.com/likec4/likec4/commit/ebeaeeff4c129dcfa2791a662767916179e30db2))
- **layout:** update layouts ([851ec59](https://github.com/likec4/likec4/commit/851ec59cbc5fe7b895470cd12133251a11897a22))
- **layout:** wrap edge label ([0f007ff](https://github.com/likec4/likec4/commit/0f007ff5f80cbb584ef82644df25d2d1ed8f0d2f))
- **lsp:** clear diagnostics for on rebuild ([46206df](https://github.com/likec4/likec4/commit/46206dfdb2a0f6210b458fbf030d543357059c8e))
- **lsp:** customize `<->` relationships ([98c8b1f](https://github.com/likec4/likec4/commit/98c8b1f14e324eab804558807ea69734d31b8231))
- **lsp:** semantic token for navigateTo ([09b1a11](https://github.com/likec4/likec4/commit/09b1a116620a7bc913382816982504fa05beafc7))
- **vscode:** update documentSelector if workspaceFolders is empty ([9678ed2](https://github.com/likec4/likec4/commit/9678ed298bb48bf92cf7dea09d09c854c026824f))
- **webcomponent:** improve dynamic view ([65c2961](https://github.com/likec4/likec4/commit/65c2961fd710a0ce60a41731fe808be0fdb0eabe))
- **deps:** update [@xyflow](https://github.com/xyflow) ([#807](https://github.com/likec4/likec4/issues/807)) ([2408e16](https://github.com/likec4/likec4/commit/2408e160f69b0497b0eefbb5c122ab30ad364b36))
- **deps:** update dependency @astrojs/starlight to ^0.24.5 ([#803](https://github.com/likec4/likec4/issues/803)) ([6cc824a](https://github.com/likec4/likec4/commit/6cc824a76b162df30bc4e63504c97ddb0af8c04d))
- **deps:** update dependency astro to ^4.11.5 ([#818](https://github.com/likec4/likec4/issues/818)) ([9cc7f44](https://github.com/likec4/likec4/commit/9cc7f44ad8833defec3c764cae0fafe70e4be852))
- **deps:** update dependency astro-og-canvas to ^0.5.3 ([#835](https://github.com/likec4/likec4/issues/835)) ([bea7ea7](https://github.com/likec4/likec4/commit/bea7ea7e20d4892031df7f42768fd18504423c1a))
- **deps:** update dependency starlight-links-validator to ^0.9.1 ([eea921b](https://github.com/likec4/likec4/commit/eea921b0e8bdbe50a78176a7bf13f650dc9061a9))
- **deps:** upgrade `monaco-vscode` ([36be81e](https://github.com/likec4/likec4/commit/36be81e2e981c288a31df0cdb915ce90496bd129))
- **deps:** upgrade mantine to 7.11 ([23bde17](https://github.com/likec4/likec4/commit/23bde17b43094180b1eaf3466938d6b3c2886e3b))
- **deps:** upgrade typescript to 5.5.2 ([dc996c8](https://github.com/likec4/likec4/commit/dc996c84ac61a58a4801c0ad130cd36e8a5c31c3))

# [1.4.0](https://github.com/likec4/likec4/compare/v1.3.0...v1.4.0) (2024-06-28)

### 🚀 Features

- **vscode:** disable experimental editor in vscode preferences ([effdef1](https://github.com/likec4/likec4/commit/effdef1402a7df94e659cf6623103a16ac4d04a9))
- **cli:** use dev server when exporting to png (faster) ([9a19db3](https://github.com/likec4/likec4/commit/9a19db3dc686fa4cbf5511b4dcdb9b1d8fe2a796))
- **diagram:** back/forward navigation buttons ([4d258ed](https://github.com/likec4/likec4/commit/4d258ed53a64e4d226b37c15897261bafa36df63))
- **react:** use html dialog for browser ([0981df2](https://github.com/likec4/likec4/commit/0981df2fa93804107635d83a00d28fcf03b68f1c))

### Bug Fixes

- **deps:** upgrade playwright to 1.45.0 ([486140b](https://github.com/likec4/likec4/commit/486140b8370ce7ae0a019c463c4ed913b43674f2))
- **deps:** upgrade vite to 5.3.2 ([cf8956f](https://github.com/likec4/likec4/commit/cf8956f3f5d68bfff667e906ff7ebbf7fea5cd28))
- **diagram:** disable blur filter in safari ([dd14526](https://github.com/likec4/likec4/commit/dd14526ebdbb736c378cb0074edbda2358ab2d02))
- **diagram:** improve rendering in safari ([d530d98](https://github.com/likec4/likec4/commit/d530d988ad987607edc5f5a8169280f2ad270c74))
- **playground:** switch to vertical layout for better mobile experience ([99b6b60](https://github.com/likec4/likec4/commit/99b6b607564b88533b0002286e9c754362c78c59))

# [1.3.0](https://github.com/likec4/likec4/compare/v1.2.2...v1.3.0) (2024-06-23)

### 🚀 Features

- **View editor**\
  Experimental layout editor (drag elements and relationships)

* **dynamic-view:** hotkeys navigation ([8e36d7b](https://github.com/likec4/likec4/commit/8e36d7b91d4d50e47b05578ba3b4e14e59576bb6)), closes [#769](https://github.com/likec4/likec4/issues/769)
* **lsp:** improve symantic highlighting ([3968e07](https://github.com/likec4/likec4/commit/3968e07bca2f578800d476c102ad216d11111e7d))
* **playground:** persistent workspace ([911c632](https://github.com/likec4/likec4/commit/911c63273a7bf0284dcce2e0aa7df22e0e39035b))

### Bug Fixes

- **deps:** upgrade langium to 3.1.0 ([a309316](https://github.com/likec4/likec4/commit/a309316834c5b5ede51e2812d2f1a0d88d4f471a))
- **diagram:** rendering performance ([2eef48b](https://github.com/likec4/likec4/commit/2eef48bed6192e32f312a709bd591a3b179f2b39))
- **diagram:** responsive dynamic view ([ad03301](https://github.com/likec4/likec4/commit/ad03301a2d0a10ae9742f00d451c0cf89b010e73))
- **lsp:** 0% opacity in specification ([bbec0a8](https://github.com/likec4/likec4/commit/bbec0a84b1e8411c6ee4c9a8efb1f0d4fbf70920))

## [1.2.2](https://github.com/likec4/likec4/compare/v1.2.1...v1.2.2) (2024-06-14)

1.2.1 did not fix [#765](https://github.com/likec4/likec4/issues/765)

## [1.2.1](https://github.com/likec4/likec4/compare/v1.2.0...v1.2.1) (2024-06-14)

### Bug Fixes

- **cli:** compatibility with vite 5.3 (closes [#765](https://github.com/likec4/likec4/issues/765), thanks to [@simonwfarrow](https://github.com/simonwfarrow))
- **deps:** playwright 1.44.1 ([3f277f7](https://github.com/likec4/likec4/commit/3f277f71cbd5cf4b3a31ea515c6f475bab20ab4d))

# [1.2.0](https://github.com/likec4/likec4/compare/v1.1.1...v1.2.0) (2024-06-12)

### 🚀 Features

**Dynamic Views [Experimental]**

Describe a particular use-case or scenario, with ad-hoc interactions (without polluting the model).

```zig
dynamic view example {
  title 'Dynamic View Example'
  customer -> web 'opens in browser'
  web -> api 'POST request'
  web <- api 'returns JSON'
}
```

Check [example](https://docs.likec4.dev/dsl/dynamic-views/)

### Bug Fixes

- **diagram:** always zoom to 1.0 on container resize ([f5b898c](https://github.com/likec4/likec4/commit/f5b898c01f90212cb4e171530e8e6142cb27c076))
- **diagram:** backdrop in safari ([94530ae](https://github.com/likec4/likec4/commit/94530ae4fe2da710337512c11a616698b06f2bdb))
- **diagram:** focus in dynamic walkthrough ([b4c1752](https://github.com/likec4/likec4/commit/b4c1752aed96049b2605ffcabc8812762c363fa9))
- **playground:** missing element type ([4aad466](https://github.com/likec4/likec4/commit/4aad4668885b0b6f88825a7fe58704b8dcf39401))
- **playground:** unique extension for each playground ([8fcfed6](https://github.com/likec4/likec4/commit/8fcfed6d8e26d43d3da5306d0985501696d2c516))

## [1.1.1](https://github.com/likec4/likec4/compare/v1.1.0...v1.1.1) (2024-05-26)

### Bug Fixes

- **diagram:** viewport transform is not rounded to integers which results in blurry nodes on some resolution ([d268344](https://github.com/likec4/likec4/commit/d268344e40c9da45fc38fcbc00451ed69c089160)), closes [#734](https://github.com/likec4/likec4/issues/734)

### Improvements

- change opacity and border style from ui ([f69dbb4](https://github.com/likec4/likec4/commit/f69dbb439a726fe691e98a65911730067fbb752c))
- diagram title panel ([#741](https://github.com/likec4/likec4/issues/741)) ([1342be4](https://github.com/likec4/likec4/commit/1342be4aee07f3256a2cb2063a6df08f15d387a2))

# [1.1.0](https://github.com/likec4/likec4/compare/v1.0.2...v1.1.0) (2024-05-24)

### Features

- Change opacity and border for compounds background ([#723](https://github.com/likec4/likec4/issues/723))

  ```zig
  view {
     include some._

     style some {
       opacity 20%
       border dashed
     }

  }
  ```

### Bug Fixes

- **app:** color scheme inheritance ([70b5243](https://github.com/likec4/likec4/commit/70b52439b83ac2644b1393cf150411f4d5e3f38f))
- **playground:** show locations ([6af55a6](https://github.com/likec4/likec4/commit/6af55a6c729fad157c13f26c948a2bf7a035e41f))

## [1.0.2](https://github.com/likec4/likec4/compare/v1.0.1...v1.0.2) (2024-05-21)

### Bug Fixes

- **vscode:** preview fails with command `likec4:open-preview` not found ([#724](https://github.com/likec4/likec4/issues/724), thanks [@4cio](https://github.com/4cio))
- **deps:** update dependency playwright to v1.44.0 ([#713](https://github.com/likec4/likec4/issues/713)) ([dd62f8d](https://github.com/likec4/likec4/commit/dd62f8da8207fe8619ddcdaa4c13fe0dfca72c17))
- **vscode:** bundling `@hpcc-js/wasm` is necessary for the extension to work properly ([6904afc](https://github.com/likec4/likec4/commit/6904afc4eb950b1255440e92b759d1d05351bd4d))

## [1.0.1](https://github.com/likec4/likec4/compare/v1.0.0...v1.0.1) (2024-05-18)

### Bug Fixes

- **lsp:** correct selection range after changes ([42999ef](https://github.com/likec4/likec4/commit/42999efb804e1f70d8352b541c5264bfefc06f5b))
- **vscode:** correct view column for preview ([6a33a48](https://github.com/likec4/likec4/commit/6a33a4834c47850644a41d304568c8007bc68d34))

### Minor

- download view as png from app ([b316dfb](https://github.com/likec4/likec4/commit/b316dfb6e3f187f8b0211788b5ab4f08e50a0abf))

# [1.0.0](https://github.com/likec4/likec4/compare/v1.0.0-rc.1...v1.0.0) (2024-05-17)

### 🚀 Features

- **View Editor**\
  VSCode Preview allows to change color, shape and switch auto-layout.\
  Changes are persistent and update sources.

  Also available in preview (via CLI), but changes are not saved back.

- **LikeC4 views as webcomponents**
  Generates JS with custom elements:

  ```html
  <script src="https://published.website/likec4-views.js"></script>
  <likec4-view view-id="index"></likec4-view>
  ```

  Always generated on `likec4 build`, but also available as `likec4 gen webcomponent`

- **New predicate `include some._`**\
  Expand and include nested elements only if they have in/out relationships (internals are not considered):
  ```zig
  view {
     include some._
  }
  ```

  Differs from `include some.*`, which includes all nested elements regardless of relationships.

  _Almost the same as_:

  ```zig
  view {
    include some
    include -> some.* ->
    exclude some.* -> some.*
  }
  ```

- **New predicate `<->`**\
  Include relationships of both directions between elements:
  ```zig
  view {
     include someA.* <-> someB.*
  }
  ```

- **CLI**\
  Builds and exports with pre-bundled CLI are 6-8x times faster\
  Allow deep-linking in GitHub Pages, closes [#661](https://github.com/likec4/likec4/issues/661)\
  Set color-scheme on export to png, closes [#685](https://github.com/likec4/likec4/issues/685)

- **New renderer**\
  Fast and responsive views on any device, based on [xyflow](https://www.xyflow.com/)

- **New sites**\
  https://docs.likec4.dev/ - (migration in progress...)\
  https://playground.likec4.dev/ - dedicated for playgrounds

# [1.0.0-rc.1](https://github.com/likec4/likec4/compare/v1.0.0-next.14...v1.0.0-rc.1) (2024-05-06)

### 🚀 Features

- **LikeC4 views as webcomponents**\
  Generates JS with custom elements:

  ```html
  <script src="https://published.website/likec4-views.js"></script>
  <likec4-view view-id="index"></likec4-view>
  ```

  Always generated on `likec4 build`, but also available as `likec4 gen webcomponent`

- **New predicate `include some._`**\
  Expand and include nested elements only if they have in/out relationships (internals are not considered):
  ```zig
  view {
     include some._
  }
  ```

  Differs from `include some.*`, which includes all nested elements regardless of relationships.

  _Almost the same as_:

  ```zig
  view {
    include some
    include -> some.* ->
    exclude some.* -> some.*
  }
  ```

- **New predicate `<->`**\
  Include relationships of both directions between elements:
  ```zig
  view {
     include someA.* <-> someB.*
  }
  ```

- **Pre-bundled CLI**\
  Builds and exports are 6-8x times faster

- **New renderer**\
  Fast and responsive views on any device, based on [xyflow](https://www.xyflow.com/)

- **Editor**\
  VSCode Preview allows to change color, shape and switch auto-layout.\
  Changes are persistent and update sources.

  Also available in preview (via CLI), but changes are not saved back.

### In Progress

- Editor: manual layout
- New docs

# [1.0.0-next.14](https://github.com/likec4/likec4/compare/v0.60.4...v1.0.0-next.14) (2024-04-30)

PRE-RELEASE

# [1.0.0-next.11](https://github.com/likec4/likec4/compare/v1.0.0-next.10...v1.0.0-next.11) (2024-04-11)

PRE-RELEASE

### Features

- webcomponents ([df430f0](https://github.com/likec4/likec4/commit/df430f0971b4d3c59e00cd560275d1b8601e0bb9))

# [1.0.0-next.10](https://github.com/likec4/likec4/compare/v1.0.0-next.2...v1.0.0-next.10) (2024-04-02)

Working on pre-release

# [1.0.0-next.2](https://github.com/likec4/likec4/compare/v1.0.0-next.1...v1.0.0-next.2) (2024-03-31)

Working on pre-release

# [1.0.0-next.1](https://github.com/likec4/likec4/compare/v1.0.0-next.0...v1.0.0-next.1) (2024-03-29)

Working on pre-release

# [1.0.0-next.0](https://github.com/likec4/likec4/compare/v0.60.3...v1.0.0-next.0) (2024-03-29)

Working on pre-release

## [0.60.4](https://github.com/likec4/likec4/compare/v0.60.3...v0.60.4) (2024-04-13)

### Bug Fixes

- **diagrams:** Icons do not render when expected in React app, see [#649](https://github.com/likec4/likec4/issues/649)
- **deps**: update dependencies

## [0.60.3](https://github.com/likec4/likec4/compare/v0.60.2...v0.60.3) (2024-03-28)

### Bug Fixes

- **layout:** "fake" a node icon with a blue square to preserve space for real icons, see [#577](https://github.com/likec4/likec4/issues/577) ([23b0881](https://github.com/likec4/likec4/commit/23b088140d374ab4eec9eb38edbf76c392897e7e))

## [0.60.2](https://github.com/likec4/likec4/compare/v0.60.1...v0.60.2) (2024-03-26)

[@mcpride](https://github.com/mcpride) reported that `likec4 export png ...` timed out _sometimes_ (see [#634](https://github.com/likec4/likec4/issues/634))

As a temporary workaround, now cli has the option to configure max attempts (retries) and set timeout. Or even ignore failures,

```
Options:
  -i, --ignore        continue if some views failed to export                            [boolean] [default: false]
  -t, --timeout       (ms) timeout for playwright operations                              [number] [default: 15000]
      --max-attempts  (number) if export failed, retry N times                                [number] [default: 4]
```

Example:

```sh
$ likec4 export png -o ./assets -i --max-attempts 3 -t 5000
```

LikeC4 sets default playwright timeout to 5sec, retries exporting failed views 3 times, and ignores these failures anyway (if there are any successful exports).

## [0.60.1](https://github.com/likec4/likec4/compare/v0.60.0...v0.60.1) (2024-03-22)

### Bug Fixes

- **cli:** `-v` returns undefined [#615](https://github.com/likec4/likec4/issues/615)
- **cli:** reuse playwright page for screenshots ([#635](https://github.com/likec4/likec4/issues/635)) ([f07c61b](https://github.com/likec4/likec4/commit/f07c61bf7fa693f931f4ff88725f73e17aa553f4)), closes [#634](https://github.com/likec4/likec4/issues/634),
- **deps:** update dependency playwright-core to v1.42.1 ([#636](https://github.com/likec4/likec4/issues/636)) ([48d7ef4](https://github.com/likec4/likec4/commit/48d7ef4874254cfb7929517f73bf4d2d256677df))

# [0.60.0](https://github.com/likec4/likec4/compare/v0.58.0...v0.60.0) (2024-03-10)

### 🚀 Features

- **Relations with container elements** [#530](https://github.com/likec4/likec4/issues/530)\
  Relations with container elements were always used to layout diagrams but were not shown as they sometimes looked quite weird.
  While solving [#614](https://github.com/likec4/likec4/issues/614) it was figured out:
  - Sometimes, Graphviz fails to ["group"](https://graphviz.org/docs/attrs/group/) more than 5 nodes (or some extra heuristics required)
  - Relations with containers look much better without hard [minlen](https://graphviz.org/docs/attrs/minlen/)
  - Results from Graphviz WASM and its binary version can be significantly different

> Compare results by starting two CLIs (with and without `--use-dot-bin`)

### Bug Fixes

- decrease the number of nodes to group 7 -> 5, closes [#614](https://github.com/likec4/likec4/issues/614)

# [0.58.0](https://github.com/likec4/likec4/compare/v0.57.1...v0.58.0) (2024-03-08)

### 🚀 Features

- **lsp:** add links to relationships ([#616](https://github.com/likec4/likec4/issues/616)) ([5f94ac3](https://github.com/likec4/likec4/commit/5f94ac3057c426e5d255bcc76cf10763702b669f)), closes [#612](https://github.com/likec4/likec4/issues/612)
- **lsp:** langium 3 ([#606](https://github.com/likec4/likec4/issues/606)) ([b12605d](https://github.com/likec4/likec4/commit/b12605dbd2c4037b939f0aba86ff5c57ca4d4777))

## [0.57.1](https://github.com/likec4/likec4/compare/v0.57.0...v0.57.1) (2024-02-23)

### Bug Fixes

- **cli:** fix build ([d750521](https://github.com/likec4/likec4/commit/d75052171fa81bb87fa920e4f2f4c7fc274d6f1a))

# [0.57.0](https://github.com/likec4/likec4/compare/v0.56.0...v0.57.0) (2024-02-23)

### 🚀 Features

- **cli:** add option to use graphviz binary (instead of bundled WASM) [#534](https://github.com/likec4/likec4/issues/534) ([205e334](https://github.com/likec4/likec4/commit/205e334d090595eac3f248660eeb1a56a1d1d307))

### Bug Fixes

- **cli:** tsx default tsconfig ([2f5b3f0](https://github.com/likec4/likec4/commit/2f5b3f00873bfa395651c1dba4fdc47d81a096a6))
- **lsp:** returns references to the same views if no changes are made ([56333e1](https://github.com/likec4/likec4/commit/56333e1e357bd37e77aaf25519ff3d86288c2a0d))
- **vscode:** use browser and node `startServer` from `@likec4/language-server` ([67e3bab](https://github.com/likec4/likec4/commit/67e3bab0431e9011e198cfd81af7c110a821b47c))

# [0.56.0](https://github.com/likec4/likec4/compare/v0.54.0...v0.56.0) (2024-02-17)

### Features

- **vscode:** setting to use local graphviz binaries (see [#534](https://github.com/likec4/likec4/issues/534) [7e93e86](https://github.com/likec4/likec4/commit/7e93e86b3406f86da48d8d302805a69a16c1a31e))

### Bug Fixes

- **core:** improve error stack trace ([06ebf81](https://github.com/likec4/likec4/commit/06ebf81806d9386ba88fde8b829b162b81ca4d9d))
- **deps:** update dependency @hpcc-js/wasm to ^2.15.3 ([#537](https://github.com/likec4/likec4/issues/537)) ([b2fc368](https://github.com/likec4/likec4/commit/b2fc368ab08c51bf1d8493a31b8f6db3957d5687))
- **deps:** update dependency @radix-ui/themes to ^2.0.3 ([#544](https://github.com/likec4/likec4/issues/544)) ([c0929a1](https://github.com/likec4/likec4/commit/c0929a1b9a6e46546ff9e9bc69bddbf2124e23bb))
- **deps:** update dependency autoprefixer to ^10.4.17 ([#561](https://github.com/likec4/likec4/issues/561)) ([56f462f](https://github.com/likec4/likec4/commit/56f462f52f986771341c27a05b63fe10676c2970))
- **deps:** update dependency jotai to ^2.6.4 ([#545](https://github.com/likec4/likec4/issues/545)) ([1f97776](https://github.com/likec4/likec4/commit/1f977764269bc4c87ca49795a92cc387260abfb5))
- **deps:** update dependency konva to ^9.3.2 ([#546](https://github.com/likec4/likec4/issues/546)) ([469c3bc](https://github.com/likec4/likec4/commit/469c3bc9f87faef0b4649f9f710677efce97367c))
- **deps:** update dependency konva to ^9.3.3 ([58db259](https://github.com/likec4/likec4/commit/58db25940db0183d125e47623a76cf4b32b0e7b3))
- **deps:** update dependency react-accessible-treeview to ^2.8.3 ([#556](https://github.com/likec4/likec4/issues/556)) ([919aede](https://github.com/likec4/likec4/commit/919aeded60b9b2382793c1adfe9b61cb04bdb1d3))
- **deps:** update dependency remeda to ^1.40.0 ([#555](https://github.com/likec4/likec4/issues/555)) ([a5797f6](https://github.com/likec4/likec4/commit/a5797f6259c46521d359460a929467694738956b))
- **deps:** update dependency remeda to ^1.40.1 ([#559](https://github.com/likec4/likec4/issues/559)) ([8815004](https://github.com/likec4/likec4/commit/8815004190e73073addf942365a770222050d9a9))
- **deps:** update dependency ts-graphviz to ^1.8.2 ([ea80d34](https://github.com/likec4/likec4/commit/ea80d34db2ad209188170243b0909f4b6d4ed177))
- **deps:** update playwright to 1.41.2 ([18416f1](https://github.com/likec4/likec4/commit/18416f1369643b827e01295e3583bdbc82ba1d3b))

# [0.55.0]

Skipped due manual (and erroneous) publishing to marketplace.

# [0.54.0](https://github.com/likec4/likec4/compare/v0.53.0...v0.54.0) (2024-01-12)

### 🚀 Features

- **lsp:** add tags to relationships ([a7e6e06](https://github.com/likec4/likec4/commit/a7e6e065759ede641dd40b9cb3d49630666bcd79))

### Bug Fixes

- **vscode:** document selector on windows ([2540f88](https://github.com/likec4/likec4/commit/2540f88094eb3b7ee620712611e7deffb545af78))

# [0.53.0](https://github.com/likec4/likec4/compare/v0.52.0...v0.53.0) (2024-01-10)

### Features

- **diagrams:** element links [#525](https://github.com/likec4/likec4/issues/525) ([bed13b5](https://github.com/likec4/likec4/commit/bed13b54463cc4e2b66a3a644a05709e0b8ff38c))
- **lsp:** DocumentHighlightProvider ([62d31b3](https://github.com/likec4/likec4/commit/62d31b3b97fc3490e7ada7dc6702d93575eca8ee))

### Fixes

- **cli:** add fs watcher inside plugin on server configuration ([73f4263](https://github.com/likec4/likec4/commit/73f4263bb185167c0ebf73609794904a77a1b1f2))
- **cli:** d2 view fails to load ([5f7690f](https://github.com/likec4/likec4/commit/5f7690fef6393df4752e3e91c21eb43bee23edd5))
- **diagrams:** minor ui improvements ([2f38eb4](https://github.com/likec4/likec4/commit/2f38eb448a5e9c6269b06b499a0d6bb3f13febde))
- **layout:** add `headArrowPoint` and `tailArrowPoint` to edges ([89a9171](https://github.com/likec4/likec4/commit/89a91711bab7c57ffb183cd5e784efdda72543b9))
- **layouts:** ts compile error and remove dead code ([667bc00](https://github.com/likec4/likec4/commit/667bc000447640b5254d9be43f3ea5bca9a8d4fb))
- **layout:** use `constraint=false` instead of `minlen=0` ([1fdc6ba](https://github.com/likec4/likec4/commit/1fdc6ba4b91766a96827beee6f92422612371f10))
- **types:** `NonEmptyArray` has defined either head or tail ([dccc52a](https://github.com/likec4/likec4/commit/dccc52a131ad4ddf29b0d09cd35661edf03c129c))

# [0.52.0](https://github.com/likec4/likec4/compare/v0.51.0...v0.52.0) (2023-12-12)

- **likec4:** preview mermaid and d2 ([02f0be2](https://github.com/likec4/likec4/commit/02f0be2cfbe79331e9db0d41352b522d1bb78e24))
- **likec4:** improve graphviz output ([954e7d0](https://github.com/likec4/likec4/commit/954e7d0ed7f0714b08f98f0a56d073f39edf1dbb))

### Bug Fixes

- **deps:** bump `@hpcc-js/wasm` to 2.15.1 ([8e51156](https://github.com/likec4/likec4/commit/8e5115685beb889dbfdf91e754ae9282f837111a))
- **graph:** remove implicit edges if there is any nested already included ([94f935f](https://github.com/likec4/likec4/commit/94f935fc38a473315eb9d8891ea9ceee26ef45f7))
- **graph:** sort graph nodes ([3c8adf7](https://github.com/likec4/likec4/commit/3c8adf779c6dc5229bca51ce1ff27b6377085890))
- **layout:** edges with reverse direction ([09edfb8](https://github.com/likec4/likec4/commit/09edfb8be5842ef28414a47b0cea9ad748b96e2d))
- **layouts:** don't use `weight` edges in graphviz layout ([60917eb](https://github.com/likec4/likec4/commit/60917eb301fc65c86c4cabee50e9689d91edf4f6))

# [0.51.0](https://github.com/likec4/likec4/compare/v0.50.0...v0.51.0) (2023-12-05)

### 🚀 Features

- **language-server:** tolerant parser, exclude only erroneous elements (previously ignored whole document) ([2c9c456](https://github.com/likec4/likec4/commit/2c9c456fff57a54a811b0e86d3e5f11aa148685b))

### Bug Fixes

- **graph:** improve compound layouts ([feec3b3](https://github.com/likec4/likec4/commit/feec3b38d4714ddfe89a5be50a445f9859a99af9))
- **graph:** correct relationship predicate ([eba2be6](https://github.com/likec4/likec4/commit/eba2be6523fee49931000548fba679453df05931))
- **generators:** indent in mermaid ([6d27249](https://github.com/likec4/likec4/commit/6d272498ba0ac8cf19e16e3facf069266fac1ce8))
- **deps:** bump `vitest` to 1.0.1 ([0666acd](https://github.com/likec4/likec4/commit/0666acd7d386a25326cba17940d7299058fa5457))
- **deps:** update dependency jotai to ^2.6.0 ([62e46f2](https://github.com/likec4/likec4/commit/62e46f2d3d602591354d1be19b022b20eb4c1fec))

# [0.50.0](https://github.com/likec4/likec4/compare/v0.49.0...v0.50.0) (2023-12-01)

### 🚀 Features

- **diagrams:** navigate button ([44d2182](https://github.com/likec4/likec4/commit/44d218257916a449ce0e3ce2a039a0e460196d6a))
- **likec4:** display other formats ([c2f5823](https://github.com/likec4/likec4/commit/c2f5823e378cca00e16e548e10db53b133a768a0))
- **likec4:** copy-to-clipboard button ([ee444ac](https://github.com/likec4/likec4/commit/ee444ac1fd6f7f6ad937bf58182a12862aecb0f9))
- **likec4:** display diagram links ([c4932e7](https://github.com/likec4/likec4/commit/c4932e763a446dd9a426a08c62be28dfee07308e))
- **likec4:** show overlay on validation error ([6f1c36f](https://github.com/likec4/likec4/commit/6f1c36f57d3097726cbe1fdc06d59eb98b9d12ad))

### Bug Fixes

- **layouts:** background color for compounds in dot ([773c1ae](https://github.com/likec4/likec4/commit/773c1ae7dc83d8341c84f0fe1cb26682e6e5a3e7))
- **deps:** update dependency type-fest to ^4.8.2 ([75c54fa](https://github.com/likec4/likec4/commit/75c54faf37e8c4e33808336420f3cd0cea5c8b7a))
- **docs:** show correct dot in playground ([9e20da9](https://github.com/likec4/likec4/commit/9e20da9e2d1e1f37f14325f79e198dc3ba2ded76))
- **graph:** sort graph nodes considering implicit edges ([a1e33a4](https://github.com/likec4/likec4/commit/a1e33a4b9a7a52ccf2e8e97bb0c01a8bf06f4b6f))
- **layouts:** improve graph layout ([e71abfe](https://github.com/likec4/likec4/commit/e71abfe923febad88e190a66e8aced13a559bba6))
- **graph:** removeRedundantImplicitEdges ([a6420dc](https://github.com/likec4/likec4/commit/a6420dca92dc3ceea079b12ee4cab1711b841757))

# [0.49.0](https://github.com/likec4/likec4/compare/v0.48.0...v0.49.0) (2023-11-23)

### 🚀 Features

- **cli:** export to JSON ([f7a5db7](https://github.com/likec4/likec4/commit/f7a5db74ad0641b051ee4a058cd11b747436a88a))

### Bug Fixes

- **codegen:** incorrect dot is generated ([fddade6](https://github.com/likec4/likec4/commit/fddade65f494f6e7ebcd45720c886de261e258ed))
- **vscode:** extension lifecycle (correct "dispose") ([ecedcd6](https://github.com/likec4/likec4/commit/ecedcd6cb608347309f6a045b55f6c13db35106e))

# [0.48.0](https://github.com/likec4/likec4/compare/v0.47.0...v0.48.0) (2023-11-21)

### Bug Fixes

- **deps:** update dependency playwright-core to ^1.40.0 ([#466](https://github.com/likec4/likec4/issues/466)) ([ac979d4](https://github.com/likec4/likec4/commit/ac979d4492bfbfc16ce86623fd5acee2626a3a26))
- **likec4:** import statements and error handling in code ([efb0797](https://github.com/likec4/likec4/commit/efb07970c6e254e0f66a32245ba95d73ce5e0039))
- **lsp:** semantic tokens overlap ([f4b9c00](https://github.com/likec4/likec4/commit/f4b9c0018975d79264c7171bfaff7bd5a8769b9c))
- **vscode:** init workspace for web ([88b043d](https://github.com/likec4/likec4/commit/88b043d10738bbcae11f21d443dc880d079355d2))

# [0.47.0](https://github.com/likec4/likec4/compare/v0.46.1...v0.47.0) (2023-11-18)

Custom navigation and links between views:

```
view view2 {
  include *
  include cloud.backend with {
    // navigate to 'view3' on click
    navigateTo view3
  }
}

view view3 {
  include *
  include cloud.backend with {
    // the same element, but navigate back to 'view2'
    navigateTo view2
  }
}
```

### 🚀 Features

- **lsp:** custom navigation ([dc428ee](https://github.com/likec4/likec4/commit/dc428eefda8959aea99f2725900e9d922a0ea7a8))
- **vscode:** add WorkspaceSymbolProvider ([f333a24](https://github.com/likec4/likec4/commit/f333a24418c931c43fb7dfe75a97dbac7248acf7))

### Bug Fixes

- **cli:** output version ([4e06953](https://github.com/likec4/likec4/commit/4e06953ee10734850d9e73965294162e4240dd36))
- **deps:** update dependency @radix-ui/themes to ^2.0.1 ([8c6802f](https://github.com/likec4/likec4/commit/8c6802f62465774a174ba2e4bad1701513b0a835))
- **deps:** update dependency jotai to ^2.5.1 ([4bb2362](https://github.com/likec4/likec4/commit/4bb2362e320f545ece5e8d20072f2d0e0e383a31))
- **deps:** update dependency nanostores to ^0.9.5 ([748554c](https://github.com/likec4/likec4/commit/748554caa4dc3b290ce6d9fb1d032dd01a276a13))
- **deps:** update dependency type-fest to ^4.7.1 ([cadebe0](https://github.com/likec4/likec4/commit/cadebe0ebd46589671f0ba23cb9d7ba97877a625))
- **layouts:** improve edge weights ([21f55cb](https://github.com/likec4/likec4/commit/21f55cb2b3ac8afbce5acca1c83c8e485ba60e63))
- **layouts:** set `minlen=0`instead of `constraint=false` for better layout ([ccad492](https://github.com/likec4/likec4/commit/ccad492688b6d41342b0f4de46202086adfb850a))
- **lsp:** allow reserved words as ID ([12636d5](https://github.com/likec4/likec4/commit/12636d5d14cc65edfb2ba70de0aa5caa96477435))
- **lsp:** make extended element resolvable inside its body ([6c3b009](https://github.com/likec4/likec4/commit/6c3b009d762bcd04f253f138f030089b8850be2a))

## [0.46.1](https://github.com/likec4/likec4/compare/v0.46.0...v0.46.1) (2023-11-14)

### Bug Fixes

- **cli:** return optimizeDeps in serve ([d8e065f](https://github.com/likec4/likec4/commit/d8e065fc05cafaa703061a7e3224ed6b1ef19ed7))

# [0.46.0](https://github.com/likec4/likec4/compare/v0.45.0...v0.46.0) (2023-11-11)

With the Langium update to version 2.1.2, the code completions in VSCode have significantly improved.

### 🚀 Features

- **core:** add depth field to compound nodes ([fe3083a](https://github.com/likec4/likec4/commit/fe3083acadd0da82d947a61f3ff6cc1997eaa1aa))
- **diagrams:** backgroung pattern ([c2bc83b](https://github.com/likec4/likec4/commit/c2bc83b0ead78e16812f2174c7ea9cbf0f5888eb))
- **graph:** sorting of relationships ([bd8d694](https://github.com/likec4/likec4/commit/bd8d694bbb7f5100efe90d432133898815ce93a4))
- **lsp:** any order of top-level statements ([#445](https://github.com/likec4/likec4/issues/445)) ([154844c](https://github.com/likec4/likec4/commit/154844c8ceb1317cba3950b2030cab3abea008c5))
- **vscode:** display error message on failed parse ([789958f](https://github.com/likec4/likec4/commit/789958f72585f4e3e3fa6e2339fef67be4c0df5e))

### Bug Fixes

- **core:** hierarchical sorting of relationships ([6325e0e](https://github.com/likec4/likec4/commit/6325e0ee7b79adff69bef9739aaf3c22128d85d1))
- **deps:** update dependency remeda to ^1.29.0 ([1ec9348](https://github.com/likec4/likec4/commit/1ec9348271e53a847c03079f7f6234a947db2b25))
- **deps:** update langium to 2.1.2 ([#423](https://github.com/likec4/likec4/issues/423)) ([ba17f44](https://github.com/likec4/likec4/commit/ba17f44bfcfa19fb46909193b7e31de2dda62025))
- **graph:** do not add element if it exists implicitly ([27b5d7d](https://github.com/likec4/likec4/commit/27b5d7d5e24aeb38fd7c75f5f9e4663979fa204c))
- **graph:** left-align for edge labels ([7e7dea8](https://github.com/likec4/likec4/commit/7e7dea82cdcad779315a4caf89e4b4393fb9c95f))
- **likec4:** improve transparent background for emded ([174f296](https://github.com/likec4/likec4/commit/174f296f11055aa1f50d0099b54dec75daeca7e2))
- **lsp:** onBuildPhase should be in async context ([2a7f0cb](https://github.com/likec4/likec4/commit/2a7f0cb98c48324429fe9d2e21198d2cfb566412))

# [0.45.0](https://github.com/likec4/likec4/compare/v0.44.1...v0.45.0) (2023-11-04)

### 🚀 Features

- **likec4:** dedicated page for export with transparent background ([e992144](https://github.com/likec4/likec4/commit/e9921449e5b1c9011b32e438244325c97c3edb78))

### Bug Fixes

- **likec4:** don't emptyOutDir on second run ([9d58f39](https://github.com/likec4/likec4/commit/9d58f39e9a07ec1ab005a78fb9d9c4445f004bc9))
- **diagrams:** absolute position for FullscreenDiagram ([29741f1](https://github.com/likec4/likec4/commit/29741f1139d44cdaaf77e78adbce736a5eaa1504))
- **diagrams:** adjust label positions ([afdad65](https://github.com/likec4/likec4/commit/afdad654ce506fda9fffa3d2f16edf15964ce067))
- **diagrams:** correct node label positions ([500f53d](https://github.com/likec4/likec4/commit/500f53d8c237540400a0dc1ea2ba32fd526a38a5))
- **diagrams:** smooth animation ([ad054ce](https://github.com/likec4/likec4/commit/ad054cee07b18f9ff6d905a74a44218fec8130e6))
- **docs:** css classes for embedded diagram ([9a0418a](https://github.com/likec4/likec4/commit/9a0418a756f3fd52900deb526e28ca4f68f8cbfe))
- **layouts:** strict align for node and edge labels ([813fd10](https://github.com/likec4/likec4/commit/813fd10bccd46ebc2d9d39686396349ca7897619))
- **vscode:** git changes were parsed too, that led to duplicate entries ([04d1a7f](https://github.com/likec4/likec4/commit/04d1a7fe4ca9dff2be2fb27f3b214495b5bdb1cc))

## [0.44.1](https://github.com/likec4/likec4/compare/v0.44.0...v0.44.1) (2023-11-02)

### Bug Fixes

- **cli:** vite ports and export output ([36e0f68](https://github.com/likec4/likec4/commit/36e0f68648c0b6f02c6de4e2450d023181305f67))
- **deps:** update dependency konva to ^9.2.3 ([b02301b](https://github.com/likec4/likec4/commit/b02301b106432148aba558e2d4a8396d278968d8))

# [0.44.0](https://github.com/likec4/likec4/compare/v0.43.1...v0.44.0) (2023-10-30)

### Features

- **diagrams:** add icon to elements to indicate they include a sub-view [#361](https://github.com/likec4/likec4/issues/361) ([8fd1a2e](https://github.com/likec4/likec4/commit/8fd1a2eb708bd5597954237f2979c056df831ee6))

## [0.43.1](https://github.com/likec4/likec4/compare/v0.43.0...v0.43.1) (2023-10-29)

### Bug Fixes

- **diagrams:** better timing for edge onhover ([2dec801](https://github.com/likec4/likec4/commit/2dec8013a256293fbc565365eaebe94908fcf2d0))
- **vscode:** do not fail if source file was removed ([96e15ff](https://github.com/likec4/likec4/commit/96e15ffcd85a320c316e527bd9a3b6b37b9d7e0c))

# [0.43.0](https://github.com/likec4/likec4/compare/v0.42.2...v0.43.0) (2023-10-29)

### 🚀 Features

- **diagrams:** highlight elements of the hovered edge ([7e65b0e](https://github.com/likec4/likec4/commit/7e65b0e3ab60ad96e55584b2326fed7a1f51b3e6))

### Bug Fixes

- **language:** add validation for incoming and outgoing expressions ([b31c1f1](https://github.com/likec4/likec4/commit/b31c1f1a520937048929a0fa5c8163240dc2be6f))

## [0.42.2](https://github.com/likec4/likec4/compare/v0.42.1...v0.42.2) (2023-10-28)

### Bug Fixes

- **graph:** handle `-> .. ->` expressions ([c7fb33e](https://github.com/likec4/likec4/commit/c7fb33ed3daefcbea95b3c4db21e0b46cd4fe81a))
- **layouts:** `haveNoOtherEdges` condition should be only for root ([095c4ac](https://github.com/likec4/likec4/commit/095c4ac3e0f97ad6debf3cb2426d0ceda3792b28))

## [0.42.1](https://github.com/likec4/likec4/compare/v0.42.0...v0.42.1) (2023-10-26)

### Bug Fixes

- **cli:** wrong vite entrypoint when embeded ([4f43536](https://github.com/likec4/likec4/commit/4f435361f2ce45e44262cadc5f4b577f92081362))

# [0.42.0](https://github.com/likec4/likec4/compare/v0.41.0...v0.42.0) (2023-10-26)

### 🚀 Features

- **cli:** export to PNG from preview ([6996184](https://github.com/likec4/likec4/commit/6996184859003fb0c67f02d22ba0e3b86029738a))

# [0.41.0](https://github.com/likec4/likec4/compare/v0.40.0...v0.41.0) (2023-10-25)

### 🚀 Features

- **diagrams:** relationship kinds by @MoBoo ([#342](https://github.com/likec4/likec4/issues/342))\
  [Docs](https://likec4.dev/docs/dsl/specification/#relationships)

  Relationship kinds allow you to express different types of relations in a model and customize styling.

  Example:

  ```
  specification {
    relationship async {
      color amber
      line dotted
      head diamond
    }
  }
  model {
    service1 -[async]-> service2
  }
  ```

- **cli:** new CLI and preview mode

  Try this in folder with your `*.c4` files

  ```bash
  npx likec4 serve
  ```

  Documentation is updating... 👷

- **cli:** export to static website

  ```bash
  npx likec4 build -o dist
  ```

- **cli:** Scaffold projects with `npm create likec4` ([ef7cf93](https://github.com/likec4/likec4/commit/ef7cf93bbb7a397a2685b7952b4a8c601656ab81))
- **diagrams:** dashed relationships by default ([3593d71](https://github.com/likec4/likec4/commit/3593d71a143720615f8783a587978dea250be24f))

### Bug Fixes

- **diagrams:** don't animate element if animation is disabled ([b039602](https://github.com/likec4/likec4/commit/b03960204963a04ba4badbacc6ea780709b81801))
- **likec4:** responsive embeds ([c8b187d](https://github.com/likec4/likec4/commit/c8b187d4207fb84312c14360e9839f3c626da3c1))
- **likec4:** use deviceScaleFactor = 2 ([ad8099a](https://github.com/likec4/likec4/commit/ad8099af1a31b3fd59c8fe3ec3833ba1b259daba))
- **likec4:** use window size for export/embed ([a0b3d6b](https://github.com/likec4/likec4/commit/a0b3d6bea49b18878aa684f1a833849e84a472e5))
- remove redundant implicit edges ([4a8daaf](https://github.com/likec4/likec4/commit/4a8daaf00444275506659a86922a32037d7ff9a6))
- use [...] for merged edges ([81282e6](https://github.com/likec4/likec4/commit/81282e698c36b964c80e9439138f2db54b8e3c05))
- vscode launch task loads source maps ([c867401](https://github.com/likec4/likec4/commit/c867401f8535654e7701664d669d0d18f9d2bd9f))

### New Contributors

@MoBoo made their first contribution in #374

# [0.40.0](https://github.com/likec4/likec4/compare/v0.37.1...v0.40.0) (2023-10-09)

### Features

- `diagrams-dev` workspace ([fc5560f](https://github.com/likec4/likec4/commit/fc5560faf56e9c53e4f08378a2e29712aac90fff))
- new cli `likec4` ([9413cec](https://github.com/likec4/likec4/commit/9413cecbc94087f7dfd136ea4d80704af965c3e5))

### Bug Fixes

- **diagrams:** fix zoom ([02ba48d](https://github.com/likec4/likec4/commit/02ba48d2a4e51f39ef0956abc9379cd48436791c))
- **language:** resolve view links ([9d1a0ca](https://github.com/likec4/likec4/commit/9d1a0ca9dcb1ce6b1749f4964a64383ed6a3a923))

## [0.37.1](https://github.com/likec4/likec4/compare/v0.37.0...v0.37.1) (2023-09-16)

### Features

- **vscode:** "Open source" from element context menu in preview panel ([8b19661](https://github.com/likec4/likec4/commit/8b196615af7180435cd894a2ec39bc6083280994))
- **vscode:** Back button in preview panel

### Bug Fixes

- **diagrams:** improve contextmenu ([487972a](https://github.com/likec4/likec4/commit/487972a52e720e7891dfab0fdd9ceab5346165ff))
- **diagrams:** use value from hash as initialViewId, if available ([2145de6](https://github.com/likec4/likec4/commit/2145de66726e9ef68b326998aedb3dc4e2c994a7))
- **language:** add index view if not present ([836a05e](https://github.com/likec4/likec4/commit/836a05e5e7a55a14e8e7bc3a372e363fe470118e))

# [0.37.0](https://github.com/likec4/likec4/compare/v0.36.0...v0.37.0) (2023-09-14)

### Features

- **language:** extends from another view ([e2a4d59](https://github.com/likec4/likec4/commit/e2a4d590921adefba1e6a951d3eaf5fda74fbd9b))\
  [Documentation](https://likec4.dev/docs/dsl/views/#extend-views)
- **cli:** export views to Mermaid ([#314](https://github.com/likec4/likec4/pull/314)), thanks to [@kcaswick](https://github.com/kcaswick)

# [0.36.0](https://github.com/likec4/likec4/compare/v0.35.0...v0.36.0) (2023-09-12)

### Features

- **cli:** option to use custom HTML template for exported png ([4e7ef2c](https://github.com/likec4/likec4/commit/4e7ef2c50ba1d00b32e061ff4ce6704b8011005b))\
  This allows use custom CSS styling and render additional elements, like View title, description or watermarks.\
  [Documentation](https://likec4.dev/docs/tools/cli/#export)

### Bug Fixes

- **language-server:** separate elements and tags in specification ([#305](https://github.com/likec4/likec4/issues/305)) ([796068f](https://github.com/likec4/likec4/commit/796068fea2e05138fbfcbfadbafabf51730eda72))
- **vscode:** improve logging and telemetry ([#310](https://github.com/likec4/likec4/issues/310)) ([cd175e2](https://github.com/likec4/likec4/commit/cd175e2633747a94ec55c53691a52875f8e73e17))

# [0.35.0](https://github.com/likec4/likec4/compare/v0.34.0...v0.35.0) (2023-09-09)

### Features

- **diagrams:** add `resetHashOnUnmount` and `onReturnToInitial` props to `useViewId` hook ([#301](https://github.com/likec4/likec4/issues/301)) ([563b35b](https://github.com/likec4/likec4/commit/563b35bb6afcbc33dcad7228c697b595d6166b88))
- update typescript to ^5.2.2 ([#298](https://github.com/likec4/likec4/issues/298)) ([956c180](https://github.com/likec4/likec4/commit/956c1804173f884355975e01438fde174cf4898c))
- use Node 20 ([faf7949](https://github.com/likec4/likec4/commit/faf79493c5e353745e1f48d0405311bfcd7f18f6))

### Bug Fixes

- babel compatiblity with Node 20.6 ([b35846c](https://github.com/likec4/likec4/commit/b35846c2fe5f0cab5491bb80fb5caf09778efcc5))
- **deps:** update vitest ^0.34.3 ([#297](https://github.com/likec4/likec4/issues/297)) ([c4a2dbf](https://github.com/likec4/likec4/commit/c4a2dbf6f6678eab95859788edc8ee10059e9d8d))
- **language-server:** memory leak on keeping reference to element ([c7e37f4](https://github.com/likec4/likec4/commit/c7e37f4cb24586ed9f8bd3fe406d31acdb079070))

# [0.34.0](https://github.com/likec4/likec4/compare/v0.33.1...v0.34.0) (2023-09-01)

### Features

- More customization in React components ([1bdf747](https://github.com/likec4/likec4/commit/1bdf747984641285af87c1f2901e4b539166a6d0))
- Updated to Langium 2.0.0 ([fc158f1](https://github.com/likec4/likec4/commit/fc158f125905d05c98543f0bb9f03bcd76ad8a81))

### Bug Fixes

- CLI fails to export image on Windows ([#281](https://github.com/likec4/likec4/issues/281)) ([cc7e054](https://github.com/likec4/likec4/commit/cc7e0545974019c667c3cf7a22f84a0f07ac0760)), closes [#280](https://github.com/likec4/likec4/issues/280)
- improve errors handling ([98735ac](https://github.com/likec4/likec4/commit/98735acd2a7b3c1e58daf3645fcfaa2dcdf16c36))
- workaround for a bug in the `chevrotain-allstar@0.3.0` ([2e20b96](https://github.com/likec4/likec4/commit/2e20b9669eea16417683162d45b9ba3b7c78cee4))

# [0.33.1](https://github.com/likec4/likec4/compare/v0.33.0...v0.33.1) (2023-08-12)

No changes, just trigger release.

# [0.33.0](https://github.com/likec4/likec4/compare/v0.32.0...v0.33.0) (2023-08-12)

### Breaking changes

> We do not change major version yet, as the project is in active development.

This release includes breaking changes in `@likec4/diagrams`:

- **diagrams:** DiagramsBrowser\
  You've already seen this component working on the project website, but it was not back-ported to the npm-module
- **diagrams:** LikeC4 factory\
  Creates components, "bound" to your model, with type checks. It ensures that only existing views can be rendered.

With [`codegen`](https://www.likec4.dev/docs/tools/cli/#codegen) command, CLI generates structured data, like:

```ts
export const LikeC4Views = {
  indexLR: {
    title: 'Landscape View'
    nodes: [/* ... */],
    edges: [/* ... */],
  },
  cloud: {
    title: 'Overview of Cloud'
    nodes: [/* ... */],
    edges: [/* ... */],
  },
}
```

This data is used to draw views with `@likec4/diagrams` react component.

```tsx
import { LikeC4 } from '@likec4/diagrams'
import { LikeC4Views } from './generated-code'

// Creates components, bound to the data (with type checks).
// It ensures that only existing views can be rendered.
const { Diagram, Responsive, Embedded, Browser } = LikeC4.create(LikeC4Views)

export const IndexView = () => <Embedded viewId={'indexLR'} />
```

[Documentaion](https://www.likec4.dev/docs/tools/react/) (in progress)

### Features

- **core:** add color to DiagramLabel ([47b7579](https://github.com/likec4/likec4/commit/47b7579b2c65dd6ba12ce444ae3a05f36acdc83a))
- **core:** add in/out edges to ComputedNode ([0ddb07c](https://github.com/likec4/likec4/commit/0ddb07c6f173ab1affb46e7e53308e37dff1c6c7))
- **core:** available in ESM/CJS
- **diagrams:** available in ESM/CJS

### Bug Fixes

- **generators:** can't infer result type from export `./compute-view` ([#267](https://github.com/likec4/likec4/issues/267)) ([1945a97](https://github.com/likec4/likec4/commit/1945a97c5ecacf9a80d26966bd68ab8a20e4f832))
- **layouts:** disable graphviz.unflatten, requires research ([5379926](https://github.com/likec4/likec4/commit/537992601c2da925cb55f783ea7621970a431290))
- **deps:** pin esbuild to 0.17 ([3d6125d](https://github.com/likec4/likec4/commit/3d6125d2311737074be64ec2c5303390e77d4c66))
- **deps:** update dependency @hpcc-js/wasm to ^2.13.1 ([#254](https://github.com/likec4/likec4/issues/254)) ([3069dab](https://github.com/likec4/likec4/commit/3069dab249b11cfc79d8a22603202ca22d99f864))
- **deps:** update dependency jotai to ^2.2.3 ([#255](https://github.com/likec4/likec4/issues/255)) ([3179777](https://github.com/likec4/likec4/commit/3179777f20dcf564bf3f2d7e17877ae41089c3b9))
- **deps:** update linters to ^6.3.0 ([717770f](https://github.com/likec4/likec4/commit/717770f947ccd102e7e57ce0ff7b0a01f5f7a869))

# [0.32.0](https://github.com/likec4/likec4/compare/v0.31.0...v0.32.0) (2023-08-04)

### Features

- Element icons ([17413f4](https://github.com/likec4/likec4/commit/17413f416ff766800f4caaa2bdc27cc1a4e7ec8e)), closes [#65](https://github.com/likec4/likec4/issues/65)

### Bug Fixes

- **core:** more accurate computeElementView ([e57c7c4](https://github.com/likec4/likec4/commit/e57c7c4cd5df627f839887aafedca4fa98a0fda2))
- **deps:** update dependency class-variance-authority to ^0.7.0 ([dd2bf46](https://github.com/likec4/likec4/commit/dd2bf465c19999b396da7253a28e502364f640a3))
- **deps:** update dependency lucide-react to ^0.263.1 ([d232c26](https://github.com/likec4/likec4/commit/d232c26851787e6b393bbda20e73f7875eb77b97))
- **deps:** update dependency turbo to ^1.10.11 ([#227](https://github.com/likec4/likec4/issues/227)) ([599c230](https://github.com/likec4/likec4/commit/599c230b0ef0af4aa91fe9a5af377886e38edf84))
- **deps:** update linters ([a347385](https://github.com/likec4/likec4/commit/a347385819a4e4f05f49af6f9e200066eca49710))

# [0.31.0](https://github.com/likec4/likec4/compare/v0.30.0...v0.31.0) (2023-07-25)

### Features

- **core:** Add tags, description, links properties to View ([13edf4c](https://github.com/likec4/likec4/commit/13edf4c4da20328dfbc1ec449989040e16596ac7)), closes [#240](https://github.com/likec4/likec4/issues/240)
- **language-server:** Export element and view properties [#240](https://github.com/likec4/likec4/issues/240)

### Known issues

- Relative links are not resolved, follow-up [#244](https://github.com/likec4/likec4/issues/244)

### Bug Fixes

- **deps:** update commitlint monorepo to ^17.6.7 ([dd29487](https://github.com/likec4/likec4/commit/dd2948741c70e0abdfafcece37189cdea57523cf))
- **deps:** update dependency body-scroll-lock-upgrade to ^1.0.4 ([b2da23d](https://github.com/likec4/likec4/commit/b2da23d05ad1915d075dfdd9115711cbdd722557))
- **deps:** update dependency eslint to ^8.45.0 ([82efda1](https://github.com/likec4/likec4/commit/82efda1e7f22b83bc520f0e2dbfb1d91bc5fe1b1))
- **deps:** update dependency jotai to ^2.2.2 ([437a50f](https://github.com/likec4/likec4/commit/437a50fcb0cfca0df716105119a2e3412913f4fa))
- **deps:** update dependency lucide-react to ^0.262.0 ([97541cb](https://github.com/likec4/likec4/commit/97541cbcebbc87bed4996e8fb2addd7a824ff523))
- **deps:** update dependency remeda to ^1.24.0 ([f7ec074](https://github.com/likec4/likec4/commit/f7ec0744303b6b104510371109311bb643925f61))
- **deps:** update dependency tailwind-merge to ^1.14.0 ([4c71882](https://github.com/likec4/likec4/commit/4c718821d516ab7c81b798aee5d394e1309fbbd4))
- **deps:** update dependency word-wrap to ^1.2.5 ([2c0569c](https://github.com/likec4/likec4/commit/2c0569cb98c803d3569381797ae9839414c74aa3))
- **deps:** update nextra monorepo to ^2.10.0 ([010447c](https://github.com/likec4/likec4/commit/010447ceab11642a99833e0507877c3879b42954))
- **deps:** update typescript-eslint monorepo to ^6.1.0 ([c0da381](https://github.com/likec4/likec4/commit/c0da3819d064b73957056bef652222964362a5ab))
- **diagrams:** unique edge key, scoped to diagram, to avoid any issues with diagram transitions ([bc270da](https://github.com/likec4/likec4/commit/bc270da381bb5b6d11c9ff6dd3e4a4322977310c))

# [0.30.0](https://github.com/likec4/likec4/compare/v0.29.0...v0.30.0) (2023-07-21)

### Features

- **diagrams:** Display technology on card, [#208](https://github.com/likec4/likec4/issues/208) ([68d6300](https://github.com/likec4/likec4/commit/68d6300d3cfd44f636f7a96a0b6447c5f5377996))

### Fixes

- **deps:** update dependency word-wrap from 1.2.3 to 1.2.4 (🔒fix: CVE 2023 26115) ([2e5f99](https://github.com/likec4/likec4/commit/2e5f99d5bd8918cf27e00598d92bd1e687f86153))

# [0.29.0](https://github.com/likec4/likec4/compare/v0.28.3...v0.29.0) (2023-07-12)

### Features

- **core:** introduce `modern-errors` and replace `tiny-invariant` ([4caeb61](https://github.com/likec4/likec4/commit/4caeb61237cb39f11736c1f1cee2ef2da345cab5))

### Performance Improvements

- simple caching for model ([f79b53c](https://github.com/likec4/likec4/commit/f79b53c9862c491065391be358c001f9c2807d65))

### Bug Fixes

- **cli:** use node:path module [#212](https://github.com/likec4/likec4/issues/212) ([5f6e1d1](https://github.com/likec4/likec4/commit/5f6e1d1ea268904492c23c222b503baea40dccc8))
- **deps:** update dependency lucide-react to ^0.259.0 ([9636a47](https://github.com/likec4/likec4/commit/9636a4782c445214a820aa6d71d732f3e1c91007))
- **deps:** update typescript-eslint monorepo to ^5.62.0 ([#209](https://github.com/likec4/likec4/issues/209)) ([2c62486](https://github.com/likec4/likec4/commit/2c624865b6f86aa35ae9210f743e9a59b971fa9c))
- **deps:** update typescript-eslint monorepo to v6 (major) ([#210](https://github.com/likec4/likec4/issues/210)) ([aff4cac](https://github.com/likec4/likec4/commit/aff4cac69ff63b7aca1c3406bd90325549d863c1))

# [0.28.3](https://github.com/likec4/likec4/compare/v0.28.1...v0.28.3) (2023-07-07)

trigger release

# [0.28.2](https://github.com/likec4/likec4/compare/v0.28.1...v0.28.2) (2023-07-07)

trigger release
