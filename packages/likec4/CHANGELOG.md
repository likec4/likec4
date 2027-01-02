# likec4

## 1.62.1

### Patch Changes

- [`3afe2ac`](https://github.com/likec4/likec4/commit/3afe2ace72be4003adc000f48c4053caeb83317b) Thanks [@davydkov](https://github.com/davydkov)! - Added the `--cache-dir` option to `likec4 start`, `build`, `validate`, `export png`, `export jpg` and `mcp`, and to `likec4-mcp`. It keeps computed layouts on disk, so projects with thousands of views do not lay out all of them again.

- [#3713](https://github.com/likec4/likec4/pull/3713) [`d0e893f`](https://github.com/likec4/likec4/commit/d0e893f2d7663750d99dc399c393f2bca64d4675) Thanks [@barust-a](https://github.com/barust-a)! - The `code-to-likec4` skill also scans C#: types, usings and ASP.NET Core routes. Resolves [#3690](https://github.com/likec4/likec4/issues/3690).

- [#3725](https://github.com/likec4/likec4/pull/3725) [`d2c9a68`](https://github.com/likec4/likec4/commit/d2c9a689a5f5ff9d3ce7684ca91990f36624b9bc) Thanks [@barust-a](https://github.com/barust-a)! - The `code-to-likec4` skill gives a file whose name starts with a digit, such as a Next.js `pages/404.tsx`, the identifier `n404`. The `_404` it used before broke every relationship to that file (`app.pages._404` reads as the `._` operator), so the generated model failed validation.

- [#3755](https://github.com/likec4/likec4/pull/3755) [`eefb02f`](https://github.com/likec4/likec4/commit/eefb02f0b786d3446ece4c25d6838e797c76bdbd) Thanks [@barust-a](https://github.com/barust-a)! - Views embedded with an `<iframe>` have a full screen button, which opens the diagram with pan and zoom. On another domain the iframe needs `allow="fullscreen"`, as in the snippet of the Share dialog. Closes [#3101](https://github.com/likec4/likec4/issues/3101).

- [#3750](https://github.com/likec4/likec4/pull/3750) [`fcdcc80`](https://github.com/likec4/likec4/commit/fcdcc801883221db8ad209fbc380fde53483cbcd) Thanks [@barust-a](https://github.com/barust-a)! - `likec4 export png` and `export jpg` use the `variant` of each dynamic view when neither `--seq` nor `--no-seq` is given. A view with `variant sequence` was exported as a diagram. "Copy as PNG" and "Save as PNG" in VS Code do the same.

- [#3749](https://github.com/likec4/likec4/pull/3749) [`9329f7d`](https://github.com/likec4/likec4/commit/9329f7d2657442ad0e36fdc4433b55673c5fd582) Thanks [@barust-a](https://github.com/barust-a)! - Export dynamic views with `variant sequence` to Mermaid and PlantUML as sequence diagrams, closes [#2308](https://github.com/likec4/likec4/issues/2308) and [#3359](https://github.com/likec4/likec4/issues/3359).

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - Faster pan and zoom of diagrams with long dashed relationships.

- [`57979e9`](https://github.com/likec4/likec4/commit/57979e9ea95007cf1711e94e4e5e5349e196c005) Thanks [@davydkov](https://github.com/davydkov)! - Large workspaces, especially with many projects, open faster and update faster after an edit.
  
  Fixed views that stayed outdated after a change in a document shared between projects: now every project that includes the document is updated, not only the one that owns it.

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - Faster pan and zoom of diagrams with many relationships.

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - Faster pan of large diagrams when they are zoomed out.

- [#3728](https://github.com/likec4/likec4/pull/3728) [`2eb20ff`](https://github.com/likec4/likec4/commit/2eb20ff24b2dc1099fdb5a7e17eda9ee7d169cfe) Thanks [@akysil](https://github.com/akysil)! - Fix a blank page when opening HTML exported with `likec4 build --output-single-file`.

- [#3722](https://github.com/likec4/likec4/pull/3722) [`e53ff56`](https://github.com/likec4/likec4/commit/e53ff563e5611406a783d9801cda0d0dd0402142) Thanks [@padamson](https://github.com/padamson)! - Graphviz-rendered text cut short by a line limit (node titles, technology, descriptions, and edge labels) now ends with an ellipsis (`…`) trimmed to fit the box width.

- [`517dbb9`](https://github.com/likec4/likec4/commit/517dbb901f8f280d37c9de5107973afe7974ef1d) Thanks [@davydkov](https://github.com/davydkov)! - Fixed hot updates of the dev server in workspaces with several projects:
  
  - a page no longer stops showing changes after a project is added or removed
  - the projects overview shows the current numbers of elements, views and relationships after an edit
  - the app switches between the single-project and the workspace navigation when the second project is added or removed

- [#3697](https://github.com/likec4/likec4/pull/3697) [`a718bc5`](https://github.com/likec4/likec4/commit/a718bc5d8360ee55822c7e03b6116d8546921030) Thanks [@flaviomartil](https://github.com/flaviomartil)! - Tags no longer have to be declared in the specification upfront. Using a tag that is not declared yet, for example `#deprecated` on an element, declares it inline and adds it to the specification. Declare tags in the specification when you need to assign them a color; a specification declaration takes precedence over inline uses.

- [`a7dc90d`](https://github.com/likec4/likec4/commit/a7dc90d552fc64e10477efb8dbc27d8f73f7433e) Thanks [@davydkov](https://github.com/davydkov)! - Fixed projects that stayed outdated in the dev server when they were changed while another project had an error, or shortly before a change in another project.

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - Labels, dashes, shadows and buttons of large diagrams stay visible while panning.

- [`f659ac2`](https://github.com/likec4/likec4/commit/f659ac22841eeb8170dcfdbfab9ef691ae829dd7) Thanks [@davydkov](https://github.com/davydkov)! - Memory use no longer grows without limit during long editing sessions, and is lower in workspaces with many projects.

- [`01fbaa7`](https://github.com/likec4/likec4/commit/01fbaa74ade2514ed60ca236435f193994e4c03a) Thanks [@davydkov](https://github.com/davydkov)! - Manual layouts are read only from the configured folder, not from its subfolders. Changes of a view are no longer hidden by an older layout of the same view in a subfolder, e.g. after changing `manualLayouts.outDir`.

- [#3757](https://github.com/likec4/likec4/pull/3757) [`22aa008`](https://github.com/likec4/likec4/commit/22aa008f7de9e89cb934f496dd6e80617576b609) Thanks [@barust-a](https://github.com/barust-a)! - Web addresses in metadata are clickable links in the element details card. Closes [#1640](https://github.com/likec4/likec4/issues/1640).

- [#3712](https://github.com/likec4/likec4/pull/3712) [`bf3f190`](https://github.com/likec4/likec4/commit/bf3f19035f43e3408d4982a4a93ad3d07feea133) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - Fix the React Flow provider error when opening the workspace map in the packaged viewer.

- [#3776](https://github.com/likec4/likec4/pull/3776) [`8c681e0`](https://github.com/likec4/likec4/commit/8c681e0b2cc60933a50c07411ffcc62c96fb782c) Thanks [@leninworld](https://github.com/leninworld)! - Fix edges disappearing on hover in large relationships browsers.

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - Relationships browser no longer freezes on elements with hundreds or thousands of relationships.

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - Relationships browser opens, pans and zooms smoothly with thousands of relationships.

- [`34038aa`](https://github.com/likec4/likec4/commit/34038aa1f749772c6628beac4976552e7c43a57d) Thanks [@davydkov](https://github.com/davydkov)! - Removed `LikeC4.syncDocumentsFromDisk()`. To pick up changes on disk, open the workspace with `watch: true` and subscribe with `onModelUpdate()`.

- [#3809](https://github.com/likec4/likec4/pull/3809) [`59d5219`](https://github.com/likec4/likec4/commit/59d521926464a4245343732176fd4e611bd57df1) Thanks [@davydkov](https://github.com/davydkov)! - Patched vulnerable transitive dependencies used by the CLI, MCP server, and related tooling.

- [`9bd0846`](https://github.com/likec4/likec4/commit/9bd0846d57444b11494e0d49406ba361df4d60d4) Thanks [@davydkov](https://github.com/davydkov)! - The VSCode extension keeps computed layouts on disk: they are available after a restart, and the editor, the MCP server and PNG export do not compute the same layouts again.

- [`f69ef1d`](https://github.com/likec4/likec4/commit/f69ef1d1582f4e0fc9abc7c08594b2061e73b8ee) Thanks [@davydkov](https://github.com/davydkov)! - Faster updates in the dev server: DOT, SVG, D2, Mermaid and PlantUML sources are not generated after each change until their page is opened.

- [#3813](https://github.com/likec4/likec4/pull/3813) [`0d6bdfa`](https://github.com/likec4/likec4/commit/0d6bdfafd0fe848281b78f1ba3790391a2fb7821) Thanks [@davydkov](https://github.com/davydkov)! - Static sites built with `likec4 build` load about 80 kB less JavaScript (gzip). After a change of the model browsers download only the changed part of the app, libraries stay in the cache.

- [#3693](https://github.com/likec4/likec4/pull/3693) [`83ca74d`](https://github.com/likec4/likec4/commit/83ca74d9fc52319934fb606f6275f6471bb28afd) Thanks [@davydkov](https://github.com/davydkov)! - The project selector, the Export menu and the theme toggle in the app header follow the LikeC4 design system: menu rows use the same 13px control text as the rest of the app, the current project is marked as the selected row, search matches use the highlight color of the theme, and the header buttons share one button style in light and dark themes.

- [#3771](https://github.com/likec4/likec4/pull/3771) [`4406fff`](https://github.com/likec4/likec4/commit/4406fffee0cb08246f27a5db4aa2cd33d69be958) Thanks [@Eliav2](https://github.com/Eliav2)! - New `enableStickyCompoundHeaders` prop of the diagram, off by default: title and buttons of a compound move along its top to stay in the view, when the compound is wider than the screen.

- [#3777](https://github.com/likec4/likec4/pull/3777) [`04fa809`](https://github.com/likec4/likec4/commit/04fa8098291ed2d1706da3855f02bfde5eeb223c) Thanks [@davydkov](https://github.com/davydkov)! - New experimental `--next` flag (`--try-next`) for `likec4 start` and `likec4 build` opens the next version of the UI, the docking shell: views open in tabs, with search, an inspector and docks. Several projects open on a workspace overview; a single project opens on its index view. "Share" copies a link that opens the tab as you see it: the view, the walkthrough step or the focus, the selection and the open panels. The same is set with `tryNext: true` in `likec4.app.config.ts` or in the options of the Vite plugin. Without the flag, the "Try new UI" button of `likec4 start` opens it from the current UI.

- [#3790](https://github.com/likec4/likec4/pull/3790) [`7d8132a`](https://github.com/likec4/likec4/commit/7d8132af0bbafa96a93e35e11491a802f363082b) Thanks [@davydkov](https://github.com/davydkov)! - Type-fest is updated to version 6.

- [#3788](https://github.com/likec4/likec4/pull/3788) [`fa36f4b`](https://github.com/likec4/likec4/commit/fa36f4b8984235ec0ac562443054aeec48976e71) Thanks [@davydkov](https://github.com/davydkov)! - The language server uses Langium 4.5. The playground editor uses Monaco 41 and Monaco Editor React 8.1.
- Updated dependencies []:
  - @likec4/log@1.62.1

## 1.62.0

### Patch Changes

- [#3630](https://github.com/likec4/likec4/pull/3630) [`8e14d01`](https://github.com/likec4/likec4/commit/8e14d01f06d4323b5a0339d4223a77981c3df41c) Thanks [@hanoii](https://github.com/hanoii)! - Add an optional third number to `autoLayout` that sets the space between top-level compounds, `autoLayout TopBottom 120 110 150`. A compound is an element shown with its children, a deployment node with its children, or a group. The space applies next to other compounds and elements on the same level, in element, dynamic and deployment views; compounds nested in another compound keep their spacing. Views without it keep their layout. Changing the layout direction or spacing in the diagram keeps a compound distance written in the source.

- [#3701](https://github.com/likec4/likec4/pull/3701) [`e8c3909`](https://github.com/likec4/likec4/commit/e8c3909559225575096628b878f9544ef0ecd72f) Thanks [@alphaNumericEntity](https://github.com/alphaNumericEntity)! - The `code-to-likec4` skill also scans Java: types, imports and Spring MVC routes

- [#3667](https://github.com/likec4/likec4/pull/3667) [`e328adf`](https://github.com/likec4/likec4/commit/e328adf1cab5c41ddbb2616863fe844fdd2834f7) Thanks [@elennaro](https://github.com/elennaro)! - The color scheme toggle stays on the current view when the page is opened with `?theme=light` or `?theme=dark`. Before, it opened a "Project not found" page.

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

- [#3626](https://github.com/likec4/likec4/pull/3626) [`5a71bd3`](https://github.com/likec4/likec4/commit/5a71bd3d1480804e8390dfbba0867167d29ae7a2) Thanks [@amandomv](https://github.com/amandomv)! - Deployment views support `rank` blocks, like element views. `rank same` can align nodes in different zones, for example a database and its replica: `rank same { prod.eu.db, prod.us.dbReplica }`. An instance listed in a `rank` block is no longer aligned with the other instances of its element. Writing a model back to DSL also prints `rank` rules of element views now, instead of failing.

- [#3640](https://github.com/likec4/likec4/pull/3640) [`5c751f1`](https://github.com/likec4/likec4/commit/5c751f1f1a8662e27b7830da7eec9e6580c492cc) Thanks [@D0ktay](https://github.com/D0ktay)! - `likec4 start` now opens a dynamic view that a `diff` introduces instead of saying it does not exist, and the overview page keeps the `?diff=` parameter.

- [`238cd87`](https://github.com/likec4/likec4/commit/238cd877182905cc035921ce3fdb8a328093dd91) Thanks [@davydkov](https://github.com/davydkov)! - A long relationship technology no longer makes the edge label very wide. It is shown on one line, cut with an ellipsis at the label's maximum width, and the full text appears on hover. In the relationship details popover, a long title or technology wraps instead of overflowing.

- [#3673](https://github.com/likec4/likec4/pull/3673) [`f7228e8`](https://github.com/likec4/likec4/commit/f7228e8f5114e2f995c4349bc5e38677042fb10a) Thanks [@amandomv](https://github.com/amandomv)! - Element kinds in `specification` can define `metadata`. Every element of the kind gets it, and the element's own metadata wins key by key, also in models made with the `Builder`. Generating DSL from the model writes the metadata on the kind.

- [#3655](https://github.com/likec4/likec4/pull/3655) [`30c84de`](https://github.com/likec4/likec4/commit/30c84de117b5516dd6855bd39d51d51e109d4681) Thanks [@amandomv](https://github.com/amandomv)! - `extend` can set `description`, `summary` and `technology` of an element, and `description` and `technology` of a relationship, when they do not have them yet. Setting a field that the element or relationship already defines, or that another `extend` sets, is a validation error. A value that comes from the element or relationship kind is a default, and `extend` replaces it.
  
  Relationship `extend` now also matches a relationship whose title comes from its kind, so its tags, links and metadata are no longer dropped.

- [#3631](https://github.com/likec4/likec4/pull/3631) [`ee06da4`](https://github.com/likec4/likec4/commit/ee06da4b95720cbf4bbe7c2b3a998a4debb25d73) Thanks [@davydkov](https://github.com/davydkov)! - Projects that have no files of their own and only use `include` paths are now listed with the other projects, so the app shows them instead of failing with `Unknown projectId`.

- [#3637](https://github.com/likec4/likec4/pull/3637) [`392f39d`](https://github.com/likec4/likec4/commit/392f39d8908c6f4118c597347753edb9205aa408) Thanks [@davydkov](https://github.com/davydkov)! - The dev server (`likec4 start --project`, the Vite plugin with `includeProjects` or a `LikeC4` instance) ignores validation errors in projects it does not serve: such errors no longer block hot reload of the included projects and are not shown in the error overlay. With `includeProjects`, `printErrors` and `throwIfInvalid` of `fromWorkspace` also check only the included projects.
  
  `getErrors`, `getWarnings`, `hasErrors` and `printErrors` of `LikeC4` accept `{ scope: 'included' }` to check only documents of the included projects.

- [#3637](https://github.com/likec4/likec4/pull/3637) [`8e4dc7d`](https://github.com/likec4/likec4/commit/8e4dc7d615944188b348d888ddcd62751d5dc874) Thanks [@davydkov](https://github.com/davydkov)! - `LikeC4.fromWorkspace` and the Vite plugin accept `includeProjects` (a project id or a list of ids) to limit the instance to these projects. The whole workspace is still parsed, so imports from other projects keep working. With a single project, it is used when no project is given, and sources outside of every project belong to it.
  
  The Vite plugin accepts a ready `LikeC4` instance with the new `likec4` option, which respects included projects. The `languageServices` option is deprecated.
  
  CLI commands with `--project` now load the workspace limited to that project, and accept the path to the project folder in every command. Sources outside of every project are now part of the selected project.
  
  `ProjectsManager.defaultProjectId` can no longer be set; pass `workspaceSettings.includeProjects` when creating the language services instead.

- [#3666](https://github.com/likec4/likec4/pull/3666) [`6473d45`](https://github.com/likec4/likec4/commit/6473d457cbd5d7c74f8e83402f4634ff35526485) Thanks [@efemelar](https://github.com/efemelar)! - The PlantUML preview now uses its own Kroki URL. Set `VITE_KROKI_PUML_SVG_URL` to choose it. If only `VITE_KROKI_D2_SVG_URL` is set and ends with `/d2/svg`, the PlantUML preview uses the same server with `/plantuml/svg`. Before, the PlantUML preview sent its source to the D2 URL and failed.

- [#3682](https://github.com/likec4/likec4/pull/3682) [`0ed6ae7`](https://github.com/likec4/likec4/commit/0ed6ae7ee430dae0e884a6043db085ea8e0b2b40) Thanks [@parisni](https://github.com/parisni)! - An edge Graphviz could not route (`triangulation failed`, no `_draw_` in its output) no longer fails the whole view: it is drawn as a straight segment between the borders of its nodes, its label in the middle, with a warning.

- [#3637](https://github.com/likec4/likec4/pull/3637) [`d337956`](https://github.com/likec4/likec4/commit/d337956973756b87ba07ee4bba09992cd98ccab1) Thanks [@davydkov](https://github.com/davydkov)! - Icons of the project are loaded together with its model, before the diagram is shown. Nodes no longer appear without icons first, and `likec4 export png` and `export jpg` no longer take screenshots before the icons are drawn.
  
  The `likec4:icons` virtual module exports `loadProjectIcons(projectId)`, which loads the icon renderer of the project and returns it, ready to render without `Suspense`.

- [#3680](https://github.com/likec4/likec4/pull/3680) [`c23bd00`](https://github.com/likec4/likec4/commit/c23bd00ee9b7aacf698cb078441ac7543fe81557) Thanks [@parisni](https://github.com/parisni)! - `--allowed-origins` for the MCP http server
  
  `likec4 mcp --http --allowed-origins https://a.example,https://b.example` (or `likec4-mcp`) restricts the
  browser origins allowed to call the server: a request with another `Origin` header is rejected with 403, and
  CORS only allows the listed origins. Clients that send no `Origin` (CLI agents, IDEs) are not affected. Without
  the flag, any origin is still allowed.

- [#3708](https://github.com/likec4/likec4/pull/3708) [`8eab039`](https://github.com/likec4/likec4/commit/8eab03960e5724dbcf5447fe6a480b269810fb5a) Thanks [@parisni](https://github.com/parisni)! - OAuth sign-in for the MCP http server
  
  `likec4 mcp --http --auth-issuer <url> --auth-resource <url>` (or `likec4-mcp`) requires an access token of the
  authorization server on `/mcp`: requests without a valid one get 401, with a `WWW-Authenticate` challenge pointing to
  the protected resource metadata served under `/.well-known/oauth-protected-resource`, from which MCP clients start
  the sign-in. `--auth-audience`, `--auth-client-ids` and `--auth-scopes` set the expected audience, the accepted
  clients and the advertised scopes. Without `--auth-issuer`, nothing changes.

- [#3681](https://github.com/likec4/likec4/pull/3681) [`f31ed47`](https://github.com/likec4/likec4/commit/f31ed47bd06aef468ead483097dd2c85d61e0b99) Thanks [@parisni](https://github.com/parisni)! - `--read-only` for the MCP server
  
  `likec4 mcp --read-only` (or `likec4-mcp --read-only`) does not register the tools and prompts that write to
  the workspace (`apply-semantic-layout`, which saves a layout snapshot), for a server shared over http.

- [#3643](https://github.com/likec4/likec4/pull/3643) [`d48102b`](https://github.com/likec4/likec4/commit/d48102bdd185ccd5a384d9eda5cc1be6940b1e03) Thanks [@davydkov](https://github.com/davydkov)! - **Save as PNG** and **Copy as PNG** keep the LikeC4 CLI and browser open between exports, so the next diagram does not pay for startup again. `likec4.export.sessionTimeout` sets how many minutes to keep them (default 10). `0` closes the process after every export.
  
  The session client also resolves whether the LikeC4 CLI is installed in a project. The VS Code extension and the CLI share it, and it starts the project's own binary when one is installed.
  
  `likec4 export png --session` serves those repeated captures: one Vite server, one browser, and a JSON request per view on stdin. Each request chooses PNG or JPEG, so one session can serve both. The process exits when stdin closes or `--idle-timeout` elapses.
  
  `LikeC4.syncDocumentsFromDisk()` re-reads workspace sources from disk and returns a revision that changes when a document changes, so a long-lived process can capture what was just saved.

- [#3631](https://github.com/likec4/likec4/pull/3631) [`84fb050`](https://github.com/likec4/likec4/commit/84fb050a0c85ad46c795f0e2761ea0248eca63f4) Thanks [@davydkov](https://github.com/davydkov)! - `likec4 export png` and `likec4 export jpg` start one browser for all projects instead of one per project, and capture views in parallel. Use the new `--concurrency` (`-j`) option to set how many views are captured at once (default 4). If some views fail, the export now finishes all projects first and then reports the failures for each project.

- [#3613](https://github.com/likec4/likec4/pull/3613) [`c4195a5`](https://github.com/likec4/likec4/commit/c4195a5f7b7c71552c3392162d12ae37e87df82d) Thanks [@amandomv](https://github.com/amandomv)! - The landing page of a single-project workspace has an Elements tab next to Views. It lists every element of the project with its kind, parent, technology, tags, relationship counts and the views it appears in. You can filter by kind or text, or show only the elements that are in no view, and clicking a row opens the element focused in its first view.

- [#3616](https://github.com/likec4/likec4/pull/3616) [`5e68d29`](https://github.com/likec4/likec4/commit/5e68d29b1a47512687f1a3118aeb91390c5db8f6) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - The projects overview can hide projects, group them into nested frames, order the frames, color the frames and projects from metadata, and draw orthogonal edges. Set `projectsOverview` in `likec4.app.config.ts`. The `by` option of `groupBy`, `colorBy` and `exclude` takes a metadata key or a function of the project. The `colors` option of `groupBy` and `colorBy` takes a function of the value too. `order` takes a list or a comparator, and `routing` takes `spline` or `ortho`. A project without the grouping key stays in its parent frame, or on the canvas.
  
  The projects overview side panel can show or hide frames and edge bundles, show only one frame, search projects, highlight a project with its neighbors, and show edge counts between frames and per project. It also shows a color legend. The overview exports to the same formats as other views: PNG, JPG, DOT, D2, Mermaid, PlantUML and Draw.io. `webapp.exportFormats` controls the formats, and the overview offers a format only when every project enables it.
  
  A large projects overview now uses reduced graphics, so zooming does not drop frames.

- [`c05f75f`](https://github.com/likec4/likec4/commit/c05f75f3c9063793a8f593eee23d1e7641305699) Thanks [@davydkov](https://github.com/davydkov)! - Search and navigation panel polish:
  
  - Search results get a clearer look: a light highlight on hover and an accent on the focused result. Workspace search uses the same style.
  - Search keeps its state when you navigate between views. It is reset when you switch to another project. An error in search no longer breaks the whole diagram.
  - In the navigation panel, clicking a folder in the breadcrumbs toggles the views list, and search also matches the folder path of a view.

- [#3648](https://github.com/likec4/likec4/pull/3648) [`cd373e9`](https://github.com/likec4/likec4/commit/cd373e9132b186cca52e4345d84139d9b09a20f8) Thanks [@davydkov](https://github.com/davydkov)! - Faster and more predictable app navigation:
  
  - Switching between projects now fits the diagram of the new project, instead of keeping the zoom and position of the previous one when both views have the same id (for example `index`)
  - The app re-renders less: pages subscribe only to the data they show
  - The sidebar with the diagrams tree is removed; use search (`Ctrl+K` / `/`) or the project overview to open views
  - An unknown project in the URL shows "not found" instead of silently opening the first project
  - Browser tab title shows the view and the project
  - `LikeC4Diagram` and `StaticLikeC4Diagram` accept a `projectId` prop, and the `navigateTo` event includes the project id
  - `IconRendererProvider` can be nested: the inner renderer is used first, and falls back to the outer one
  - Fixed types of `likec4:*` virtual modules (`likec4/vite-plugin/modules`), where `LikeC4Model` resolved to `any`

- [#3614](https://github.com/likec4/likec4/pull/3614) [`f643a23`](https://github.com/likec4/likec4/commit/f643a236558306e124b931d08a48b5e45a6ad6bf) Thanks [@amandomv](https://github.com/amandomv)! - Editing `.c4` files with the Vite plugin now updates server-rendered pages too. The plugin only reloaded the model for the browser, so a page that reads the model on the server, such as an Astro or Starlight page, kept showing the old model until the dev server was restarted.

- [#3631](https://github.com/likec4/likec4/pull/3631) [`78a0a62`](https://github.com/likec4/likec4/commit/78a0a623178acb920ecaed9e001aa24b8829be2f) Thanks [@davydkov](https://github.com/davydkov)! - In dev mode, `likec4:single-project` and `likec4:react` now update when projects are added, removed or renamed, instead of keeping the previous project until a full reload.

- [#3695](https://github.com/likec4/likec4/pull/3695) [`9a784d3`](https://github.com/likec4/likec4/commit/9a784d3796e6a0fb941071e7b09e6f215ea46b7a) Thanks [@davydkov](https://github.com/davydkov)! - The dynamic view walkthrough now always uses the step outline, in both the Diagram and the Sequence variant. The outline shows the steps, the notes of the current step and the nested flows. The old walkthrough controls in the top bar (Stop, Previous, step counter, Next), the separate notes panel and the orange frame for parallel steps are gone. The `likec4.walkthrough.parallelFrame` color token is removed.
- Updated dependencies []:
  - @likec4/log@1.62.0

## 1.61.1

### Patch Changes

- [#3574](https://github.com/likec4/likec4/pull/3574) [`d767d56`](https://github.com/likec4/likec4/commit/d767d565836464041f891269fd5700902a666417) Thanks [@davydkov](https://github.com/davydkov)! - `likec4` now bundles `@likec4/core` and exposes it under the same subpaths: `likec4/core`, `likec4/core/builder`, `likec4/core/compute-view`, `likec4/core/geometry`, `likec4/core/model`, `likec4/core/styles`, `likec4/core/types` and `likec4/core/utils`. The layout engine is available as `likec4/layouts`, typed against the same core. `likec4/react` and the bundled app share this single copy. If you import both `likec4` and `@likec4/core`, you now get two separate copies, so `instanceof` checks between them won't work; prefer `likec4/core/*`.

- [#3460](https://github.com/likec4/likec4/pull/3460) [`9cd23df`](https://github.com/likec4/likec4/commit/9cd23df2fb521b4a4ceb4742fbc9f247660bb550) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - A diff can introduce a dynamic view, including a sequence diagram. The view stays out of the model until the diff is applied. While the diff is selected, open it from "In this diff" in the sidebar. Apply moves the view into a `views` block.

- [#3575](https://github.com/likec4/likec4/pull/3575) [`ae68ffd`](https://github.com/likec4/likec4/commit/ae68ffd1fe31240182755869d32e6a51d05e3cb8) Thanks [@amandomv](https://github.com/amandomv)! - `likec4 export json` writes a workspace with a single named project once, as one model, instead of twice. Sources outside that project are skipped with a warning, as they were never exported. See [#3572](https://github.com/likec4/likec4/issues/3572).

- [#3481](https://github.com/likec4/likec4/pull/3481) [`e7b95b1`](https://github.com/likec4/likec4/commit/e7b95b13cad284232cb1c226b83f82533ebafc38) Thanks [@gregoreficint](https://github.com/gregoreficint)! - Image exports with `--notation` can place the notation in any corner with `--notation-position` (default `bottom-right`) and choose the labels with `--notation-text`: `short` (text before the first `:`, default), `full` or `kind`. Notation text is no longer cut off, and the panel has a translucent background, so it stays readable in viewers that show transparency as dark.

- [#3601](https://github.com/likec4/likec4/pull/3601) [`11140ec`](https://github.com/likec4/likec4/commit/11140ec792989365f698632922c48a93a5309759) Thanks [@gregoreficint](https://github.com/gregoreficint)! - The description panel of exported images (`--description`) takes the height of its text, so descriptions with lists or several paragraphs are no longer cut off before the maximum height.

- [#3582](https://github.com/likec4/likec4/pull/3582) [`30741ee`](https://github.com/likec4/likec4/commit/30741ee78629badaa0fcf6b016b0d8992f1b17f7) Thanks [@kindasorrow](https://github.com/kindasorrow)! - `likec4 start` now serves HMR over the dev server port unless `--hmr-port`, `HMR_PORT` or `server.hmrPort` is set. In Docker you only need to publish `5173`, and live updates also work behind a reverse proxy or a forwarded port. Before, the HMR WebSocket ran on a separate port from the 24678-24690 range, and if that port wasn't published, live updates stopped without any error on the page.

- [#3612](https://github.com/likec4/likec4/pull/3612) [`30d96fc`](https://github.com/likec4/likec4/commit/30d96fcb6c26950bb8213e5cd1ce5abe59cc928c) Thanks [@davydkov](https://github.com/davydkov)! - The projects overview page in a multi-project workspace is redesigned. Projects now open as cards by default, each showing the project's contact person, its folder in the workspace, and which projects it depends on or is used by; element, relationship and view counts appear when you hover a card. The page also has a table view, sorting and workspace totals; the previous diagram is still available as the Map view.
  
  A single-project workspace gets the same look: the project's views as cards with diagram previews or as a table, with the project totals, sorting by name, folder or type, and the same search.
  
  The projects page can now search inside every project: press `⌘K` or `/` to find elements and views across the whole workspace, grouped by project. Type `@name` to limit the search to one project; `kind:` and `#tag` work as in the diagram search.
  
  `Overlay` from `@likec4/diagram/custom` accepts `motionPreset="lift"`: a short fade with an 8px drop instead of the scale-in, for full-screen palettes.
  
  `likec4:projects` now includes each project's `contactPerson` from its config.
  
  In dev mode, clicking a project's folder on its card opens the project config in your editor, and "go to source" in a diagram opens the element, relationship or view at its exact position.
  
  Project cards flag views whose manual layout has drifted; hover the warning to see which views and jump to them.
- Updated dependencies []:
  - @likec4/log@1.61.1

## 1.61.0

### Patch Changes

- [#3522](https://github.com/likec4/likec4/pull/3522) [`05880a4`](https://github.com/likec4/likec4/commit/05880a45fb64374aef9f2fd4544d301b2999055c) Thanks [@davydkov](https://github.com/davydkov)! - Experimental app config: keep the options of the CLI in `likec4.app.config.ts` (with `defineAppConfig` from `likec4/config`) instead of repeating flags. `likec4 start`, `build`, `preview`, `export png/jpg`, `gen react` and `gen webcomponent` read it; flags still win over the file.
  
  New flags: `--app-config <file>` and `--no-app-config`, `--customization <file>` for UI customization, and `--theme` for `likec4 start`.
  
  In the Vite plugin, `title`, `theme`, `useHashHistory` and `webcomponentPrefix` are now top-level options; `appConfig` is deprecated.

- [#3519](https://github.com/likec4/likec4/pull/3519) [`ac998d8`](https://github.com/likec4/likec4/commit/ac998d80731e01ffed58b9c7e779fc79a51abc80) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Accept `.c4` files saved with a UTF-8 byte order mark (BOM). Such files, which some Windows editors write by default, failed to parse with `unexpected character` at offset 0.

- [`cfa6975`](https://github.com/likec4/likec4/commit/cfa697584f1d7e5e66719569f88e24e092269080) Thanks [@davydkov](https://github.com/davydkov)! - Element details put the description first: technology, links and metadata move to a sidebar that can be resized or hidden (the layout is remembered), and element kind and tags move to the footer of the card. The card remembers its size after you resize it and stays inside the window when dragged; double-click its title or the resize handle to reset its size and position.
  
  The card header shows the element id; hover a part of it to highlight the path to that parent. When an element has a summary that differs from its description, the summary is collapsed above the description and expands on click.
  
  Metadata shows every value at once. Click a key or a value to find other elements with the same metadata. Search supports `meta:key` and `meta:key=value` queries.
  
  The style preset adds a `fieldLabel` text style for small all-caps field labels.

- [#3458](https://github.com/likec4/likec4/pull/3458) [`6361dbc`](https://github.com/likec4/likec4/commit/6361dbc62c8f7c198d4721fce9cdfb4ca66ce0ef) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - Element details, relationship details, and the relationship browser stay available on compare views, including elements a diff adds or removes. The details card shows the diff status.

- [#3496](https://github.com/likec4/likec4/pull/3496) [`615a6d1`](https://github.com/likec4/likec4/commit/615a6d194299331fe361ae52087e638b590389a7) Thanks [@davydkov](https://github.com/davydkov)! - TypeScript and JavaScript project configs (`likec4.config.ts`, `.mts`, `.cts`, `.mjs`, `.cjs`, `.js`) are no longer experimental. They are now loaded with [jiti](https://github.com/unjs/jiti) instead of esbuild: loading no longer writes temporary `*.bundled_*.mjs` files next to your config, the VSCode extension loads configs faster and is smaller, and `esbuild` is no longer installed with `likec4`, `@likec4/lsp` and `@likec4/mcp`. If you use `@likec4/config` or `@likec4/language-server` directly, install `jiti` instead of `bundle-require` and `esbuild` to load non-JSON configs.
  
  Fixed: changes to a project config (for example, title or styles) were not applied to the model until the project files were edited.

- [#3490](https://github.com/likec4/likec4/pull/3490) [`dcf8fef`](https://github.com/likec4/likec4/commit/dcf8fef824432db03c19ea5e30e218d7c2790e38) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - The files listed in `styles.customCss` are now read and their CSS is applied to diagrams. Before, the option was validated but had no effect.

- [#3522](https://github.com/likec4/likec4/pull/3522) [`f4f7055`](https://github.com/likec4/likec4/commit/f4f70552bc8a4aa41e4e01fe557130054eea916f) Thanks [@davydkov](https://github.com/davydkov)! - Experimental UI slot customization: override or wrap registered shell components (`LikeC4Diagram`, `ElementShape`, logos, …) with `CustomizationProvider` and `defineCustomComponents` from `@likec4/diagram/custom` (also available via `likec4/react`).

- [#3495](https://github.com/likec4/likec4/pull/3495) [`2f29031`](https://github.com/likec4/likec4/commit/2f29031acc36016d77502734923a0ef585051943) Thanks [@davydkov](https://github.com/davydkov)! - `diagrams()` is deprecated, use `layoutedModel()` instead. Manual layouts are applied by the views of the layouted model: `model.view(id).$layouted` returns the view with manual layout applied, `$view` returns the latest auto layout.
  
  The `likec4/fetchLayoutedModel` LSP request now returns the same data as `layoutedModel()`: views are auto-layouted and manual layouts are in `manualLayouts`. Use `LikeC4Model.create(model).view(id).$layouted` to get a view with manual layout applied.

- [#3503](https://github.com/likec4/likec4/pull/3503) [`be65d6c`](https://github.com/likec4/likec4/commit/be65d6c93d61f3444a9889e3ea1b38092da151e7) Thanks [@davydkov](https://github.com/davydkov)! - Comparing the manual layout with the latest auto layout is now a dedicated diagram mode. Closing the comparison, navigating to another view or printing always returns to the manual layout. This also fixes the VS Code preview, which kept showing the next view in auto layout after you navigated away while comparing. The comparison is no longer restored after a page reload.
  
  `DiagramApi` gets `startCompare()` and `endCompare()`, and `toggleFeature()` now accepts only `'ReadOnly'`. Replace `toggleFeature('CompareWithLatest')` with these methods.

- [#3479](https://github.com/likec4/likec4/pull/3479) [`5918048`](https://github.com/likec4/likec4/commit/5918048ad85879b8dfd595c5cdfe49ce07db9d17) Thanks [@parse](https://github.com/parse)! - Export the syntax tree types as `ast` (type-only) from `likec4` and `@likec4/language-server`, so tools built on the language services can type the nodes they read, for example `import type { ast } from 'likec4'` and `ast.Relation`.

- [`cfa6975`](https://github.com/likec4/likec4/commit/cfa697584f1d7e5e66719569f88e24e092269080) Thanks [@davydkov](https://github.com/davydkov)! - Escape closes the search opened on top of element details, instead of closing the details card. Arrow keys move the caret in the search input while an element is selected.

- [#3492](https://github.com/likec4/likec4/pull/3492) [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f) Thanks [@davydkov](https://github.com/davydkov)! - Links to elements and views in Markdown (`[[cloud.api]]`, `[[view:index]]`) show the element or view title (or your label) in PlantUML, Draw.io and Markdown exports and in MCP tool results, instead of the raw `[[…]]`. Broken links show their target. The LikeC4 DSL export keeps the links as written.
  
  In the model API, `description`, `summary` and `notes` resolve links to titles in `.text` and `.html` (`.md` stays as written), and `LikeC4Model.resolveMarkdownRef` and `resolveMarkdownRefs` from `@likec4/core/utils` resolve links for your own outputs.

- [#3494](https://github.com/likec4/likec4/pull/3494) [`5d6ba6b`](https://github.com/likec4/likec4/commit/5d6ba6bc428fdbf6a224cdb2b65187ca162d8a45) Thanks [@davydkov](https://github.com/davydkov)! - Relationship labels are measured with the diagram font (IBM Plex Sans) during layout, so the space reserved for a label matches the rendered label exactly and labels no longer overlap or leave extra gaps. Long labels wrap by width into balanced lines instead of by character count.
  
  In the relationships browser and relationship details, labels are laid out together with elements: they no longer overlap each other, and every relationship goes through its label.
  
  Elements are measured the same way: an element keeps the width of its size and grows in height only when its title, technology and description do not fit. Technology is always shown on a single line.
  
  The style preset exports `EdgeLabelMetrics`, `ElementNodeMetrics` and `DefaultFontFamily` from `@likec4/style-preset/defaults`, the metrics used by both the label styles and the layouts.

- [#3366](https://github.com/likec4/likec4/pull/3366) [`ca1ba7b`](https://github.com/likec4/likec4/commit/ca1ba7b20116671ac1d2c3a71408d5e504e21989) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - Model diffs, see [discussion #1192](https://github.com/likec4/likec4/discussions/1192): new `diff` block, a named change set of the model (`remove` elements and relationships, `add` model elements, `extend` existing elements). The model stays as is: diffs are validated against it, and views can reference elements that a diff adds.

- [#3366](https://github.com/likec4/likec4/pull/3366) [`c313fb0`](https://github.com/likec4/likec4/commit/c313fb0ad5428e6cec5f752dcdf0d290a686b0dc) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - Model diffs: apply, discard and safe delete, see [discussion #1192](https://github.com/likec4/likec4/discussions/1192):
  
  - Apply or discard a diff: the `add` blocks are merged into the element definitions of the model files. Code actions in the editor, `likec4 diff list`, and `likec4 diff apply|discard [--dry-run]`.
  - Overlapping diffs (both change the same element or relationship, or one depends on the other) are reported on both diffs and never resolved automatically: applying an overlapping diff needs a confirmation (`--accept-overlaps`). Other diffs are never edited; the diffs an edit breaks are reported.
  - Safe delete: remove an element and everything that references it in one edit, with a dry run that reports relationships, deployed instances, affected views and orphans. Code action in the editor, `likec4 safe-delete [--dry-run]`, and the MCP tools `removal-impact` and `list-diffs`.

- [#3366](https://github.com/likec4/likec4/pull/3366) [`250bd2c`](https://github.com/likec4/likec4/commit/250bd2c4ec45c5ee24c54844cf9a0bb64d653140) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - Model diffs in the UI, see [discussion #1192](https://github.com/likec4/likec4/discussions/1192):
  
  - Compare views: the view before and after the diff in one diagram, with added, removed and modified elements and relationships marked. Switch between as-is, changes and to-be modes in the playground, `likec4 start` and static builds (`likec4 build`). Vite plugin users get them from the `likec4:diffs` virtual module.
  - Playground: review the changes of each file before they are applied, and roll back an applied change.

- [#3467](https://github.com/likec4/likec4/pull/3467) [`65d60b8`](https://github.com/likec4/likec4/commit/65d60b82affcbd39d194c44cba55bf6a8918332e) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - Navigation thumbnails of dynamic views with `variant sequence` now show the sequence layout instead of a flow layout fitted into the wrong bounds.

- [#3510](https://github.com/likec4/likec4/pull/3510) [`9df351e`](https://github.com/likec4/likec4/commit/9df351ecc896ccf3bbbcefbb9c87c2fe5375bc94) Thanks [@davydkov](https://github.com/davydkov)! - Single-project site URLs stay unchanged (no `/project/` in the address bar).
  
  On multi-project sites, `/view`, `/embed`, and `/export` without `/project/:id` no longer open the first project (they are not found). The multi-project embed share link is `/project/:id/embed/...`.

- [#3504](https://github.com/likec4/likec4/pull/3504) [`3cce820`](https://github.com/likec4/likec4/commit/3cce820fadd11839d6bd745cf611722085558065) Thanks [@davydkov](https://github.com/davydkov)! - Smaller bundles: the unused brotli decoder (~490KB) is no longer bundled with the text measurement.

- [#3440](https://github.com/likec4/likec4/pull/3440) [`7ad172a`](https://github.com/likec4/likec4/commit/7ad172af74d0de82577c8dc73cf7ce7550a3e3a4) Thanks [@AndersHogqvist](https://github.com/AndersHogqvist)! - Update the container image to Debian 13. Fixes [#3426](https://github.com/likec4/likec4/issues/3426)

- [#3512](https://github.com/likec4/likec4/pull/3512) [`423b253`](https://github.com/likec4/likec4/commit/423b253443bab390086906d05e9ec091de1f698c) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - `likec4 validate` now checks the layout of every project in a multi-project workspace, instead of failing with "Specify exact project". Layout drifts point at the view's file inside its project folder.

- [#3493](https://github.com/likec4/likec4/pull/3493) [`0da542e`](https://github.com/likec4/likec4/commit/0da542e11708825061395fa25b91a1236ed9241e) Thanks [@davydkov](https://github.com/davydkov)! - `likec4 validate` prints warnings and accepts `--max-warnings <n>` to fail when there are more than `n` warnings, so CI can fail on any warning with `--max-warnings 0`. Without the flag, warnings do not change the result or the exit code. JSON output adds `warnings`, `maxWarnings`, and `totalWarnings`/`filteredWarnings` stats; `--file` limits warnings the same way as errors.
  
  `LikeC4` adds `getWarnings()`, which returns validation warnings in the same shape as `getErrors()`.

- [#3522](https://github.com/likec4/likec4/pull/3522) [`02471ff`](https://github.com/likec4/likec4/commit/02471ffcbc5021fecd39958f0824aa6a1074adb2) Thanks [@davydkov](https://github.com/davydkov)! - Virtual modules `likec4:react`, `likec4:single-project` and `likec4:model` export `isLikeC4ViewId(value)`, a type guard that checks whether a value is a view id of the project.

- [#3522](https://github.com/likec4/likec4/pull/3522) [`a2fef32`](https://github.com/likec4/likec4/commit/a2fef32aa98957b87b7737dddb6ca4b4182f44ad) Thanks [@davydkov](https://github.com/davydkov)! - Virtual module `likec4:react` also exports `IconRenderer`, `$likec4model` and `$likec4data`. Project icons are loaded on demand, so each project's icons are in a separate chunk.

- [#3522](https://github.com/likec4/likec4/pull/3522) [`2858b02`](https://github.com/likec4/likec4/commit/2858b0267416f367c26f237832bf2c62ae05c8d4) Thanks [@davydkov](https://github.com/davydkov)! - Experimental `customization` option in the LikeC4 Vite plugin: path to a file that default-exports `defineCustomComponents(...)` from `likec4/react`. Its UI overrides are applied to the LikeC4 application and to the components from `likec4:react`.
- Updated dependencies [[`dcf8fef`](https://github.com/likec4/likec4/commit/dcf8fef824432db03c19ea5e30e218d7c2790e38), [`129495d`](https://github.com/likec4/likec4/commit/129495d8a8b24a3189c5fdf84886ab7d4eb37b09), [`aaa53f4`](https://github.com/likec4/likec4/commit/aaa53f42e7e3d20aa0cc85b7c63b4d2b1753738c), [`3928222`](https://github.com/likec4/likec4/commit/3928222677937716bec5fe3f0999362cbba0dd27), [`c5eaa85`](https://github.com/likec4/likec4/commit/c5eaa85423a74f43f3e233e3c2db5aade1b9ed12), [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f), [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f), [`3a4bb8b`](https://github.com/likec4/likec4/commit/3a4bb8bd62ff1ce2af560d6280622cd5908395c6), [`b7ebce3`](https://github.com/likec4/likec4/commit/b7ebce3c1cdd0f9d92ff284a82e09e07b76f935d), [`ca1ba7b`](https://github.com/likec4/likec4/commit/ca1ba7b20116671ac1d2c3a71408d5e504e21989), [`c313fb0`](https://github.com/likec4/likec4/commit/c313fb0ad5428e6cec5f752dcdf0d290a686b0dc), [`9e106b8`](https://github.com/likec4/likec4/commit/9e106b8d205b589d49e9c72d2a80dcdfb74a4aa1), [`d1f5178`](https://github.com/likec4/likec4/commit/d1f51781912a64284403e707f734379699acc385)]:
  - @likec4/core@1.61.0
  - @likec4/icons@1.46.5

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
- Updated dependencies [[`3e1abd7`](https://github.com/likec4/likec4/commit/3e1abd7365dfc2d2fa749415fbef64580ef71c75), [`1c22fb0`](https://github.com/likec4/likec4/commit/1c22fb0bc42d9a0c7a9411efba39546aeeb55437), [`a25fcfa`](https://github.com/likec4/likec4/commit/a25fcfae8e47f3c5c3189b3e534a9c9be4a6aead), [`feb3f4e`](https://github.com/likec4/likec4/commit/feb3f4e4cacb9f456161145f97aeed7143160599), [`1332900`](https://github.com/likec4/likec4/commit/1332900ecc79a10aaa81c5aef2334c6a018974dc), [`2bf291e`](https://github.com/likec4/likec4/commit/2bf291e6deec01c679e62c881a394eb9a53c51cd), [`3e1abd7`](https://github.com/likec4/likec4/commit/3e1abd7365dfc2d2fa749415fbef64580ef71c75)]:
  - @likec4/core@1.60.0

## 1.59.4

### Patch Changes

- [#3238](https://github.com/likec4/likec4/pull/3238) [`6bfec95`](https://github.com/likec4/likec4/commit/6bfec95f9855760c58e0efd7e89cdab3867e0462) Thanks [@cry999](https://github.com/cry999)! - Respect a dynamic view's configured variant when the URL does not explicitly select one

- [#3267](https://github.com/likec4/likec4/pull/3267) [`488d850`](https://github.com/likec4/likec4/commit/488d850b9c1d2a0c65c551140dd983361544e69a) Thanks [@chiliec](https://github.com/chiliec)! - Allow hiding element and relationship `title`/`technology` in views via an empty string in `with { ... }`
- Updated dependencies [[`4e6ee7a`](https://github.com/likec4/likec4/commit/4e6ee7afc526f3dcacd2b5fb03c9d669c3b78cad), [`add966b`](https://github.com/likec4/likec4/commit/add966b37a0df38e57b84181c3d67f973c099dd2), [`f0f3ec6`](https://github.com/likec4/likec4/commit/f0f3ec65212ff0bd0e7d2849d11bebeeeb070c90)]:
  - @likec4/core@1.59.4
  - @likec4/icons@1.46.4

## 1.59.3

### Patch Changes

- [`2f41d09`](https://github.com/likec4/likec4/commit/2f41d0995c4f3fada1da41032865ef1aaeb64032) Thanks [@davydkov](https://github.com/davydkov)! - Add `likec4 publish` to upload Graphviz-layouted models to LikeC4 Cloud as a snapshot of the current commit. Publishes every project in the workspace by default, or a single one with `-p`. Repository, commit, branch and tag are read from git and from GitHub Actions environment variables, and can be overridden with `--origin`, `--sha`, `--branch` and `--tag`. Authenticate with `--token` or the `LIKEC4_PUBLISH_TOKEN` environment variable; point at another instance with `--url` or `LIKEC4_CLOUD_URL`. Validation errors block the publish unless `--force` is passed. Publishing the same commit again overwrites its snapshot, and projects accumulate into it.

- [#3193](https://github.com/likec4/likec4/pull/3193) [`6028026`](https://github.com/likec4/likec4/commit/6028026b824d5fe25fe8fc0c8a73556fb5784206) Thanks [@Abhirup0](https://github.com/Abhirup0)! - Fix `--theme light` and `--theme dark` export flag not applying the requested theme in PNG and JPEG diagram exports.

- [#3182](https://github.com/likec4/likec4/pull/3182) [`d1099dd`](https://github.com/likec4/likec4/commit/d1099dd4cd14ab0aec891eb66622f0c070530345) Thanks [@luantaraschi](https://github.com/luantaraschi)! - `likec4 validate --file` now counts every file matched by the filter in `filteredFiles`, including files with no diagnostics. It previously counted only files that carried errors, so a clean matched file reported `filteredFiles: 0`.

- [#3160](https://github.com/likec4/likec4/pull/3160) [`5b09f1d`](https://github.com/likec4/likec4/commit/5b09f1d2880664635f40b2fb21781332144e75c9) Thanks [@StefanStuehrmann](https://github.com/StefanStuehrmann)! - Add a Markdown generator and `export markdown` CLI command. `generateMarkdown` renders a
  project's views as a single GitHub-flavored Markdown document (optionally with a project
  overview from `options.description`), reusing `generateMermaid` for each embedded diagram.
  `likec4 export markdown [path]` writes one `README.md` per project into that project's own
  folder — following the `export png`/`json` precedent of iterating all projects by default,
  with `--project` to restrict to one — so the rendered architecture is browsable directly on
  GitHub, with no server and no manual diagram assembly.

- [#3204](https://github.com/likec4/likec4/pull/3204) [`bf36d22`](https://github.com/likec4/likec4/commit/bf36d2210b1c26d6703f18de63d468f3cb47cf01) Thanks [@tnucera](https://github.com/tnucera)! - Fix `likec4 mcp` ignoring the `LIKEC4_WORKSPACE` environment variable. The command overrode the shared `path` default, so the workspace always fell back to the current directory and the server silently served an empty model. Behaviour now matches the documented help text and the other commands.

- [#3078](https://github.com/likec4/likec4/pull/3078) [`61677a8`](https://github.com/likec4/likec4/commit/61677a8e5861f36c12e4f379f1623d9af455fa30) Thanks [@ckeller42](https://github.com/ckeller42)! - Allow generated webapps to limit available export formats from project config.

  Omitting `webapp.exportFormats` keeps all current formats enabled; an empty list hides webapp exports.
- Updated dependencies [[`0888635`](https://github.com/likec4/likec4/commit/0888635f3269978599d0fd724529f876332b362c), [`39dc9cf`](https://github.com/likec4/likec4/commit/39dc9cfc729d2e92d9dd0bb4553ed5abca0a3e5d), [`dc7eba2`](https://github.com/likec4/likec4/commit/dc7eba24559706f2e41ee5f8bfd66e79363de435), [`260ac73`](https://github.com/likec4/likec4/commit/260ac730bdfdeb5a27d4a23497b14ad3e2670de6), [`8a4a690`](https://github.com/likec4/likec4/commit/8a4a6905d5cfd63c1c2e443ea93ad86aba474d5e)]:
  - @likec4/core@1.59.3
  - @likec4/icons@1.46.4

## 1.59.2

### Patch Changes

- Updated dependencies []:
  - @likec4/core@1.59.2
  - @likec4/icons@1.46.4

## 1.59.1

### Patch Changes

- Updated dependencies []:
  - @likec4/core@1.59.1
  - @likec4/icons@1.46.4

## 1.59.0

### Minor Changes

- [#2984](https://github.com/likec4/likec4/pull/2984) [`061e687`](https://github.com/likec4/likec4/commit/061e6872ee80b1381d3ec047663a22d1ebe6bab5) Thanks [@davydkov](https://github.com/davydkov)! - Add programmatic enrichment + DSL writeback for loaded workspaces (resolves [#2833](https://github.com/likec4/likec4/issues/2833)).

  - `Builder.fromParsed(data, mode?)` — seed a `Builder` from an existing `ParsedLikeC4ModelData`. The returned builder is `Builder<AnyTypes>` (kinds/FQNs unknown at compile time); pass an explicit generic to opt back into a typed Builder. `mode` (`'strict'` | `'editable'`, default `'editable'`) controls duplicate handling: in `editable` mode re-declaring an existing FQN with the same kind edits it in place; pass `'strict'` to throw on duplicates instead.
  - `LikeC4.parsedModel(project?)` — exposes the parsed model on the public `LikeC4` instance.
  - `LikeC4.toBuilder(mode?, project?)` — returns a Builder seeded from the parsed workspace; chain `.model(...)` / `.deployment(...)` / `.views(...)` to extend it. Defaults to `editable` (re-declaring a loaded element edits it); pass `'strict'` for a builder where duplicate FQNs throw.
  - `LikeC4.toTypedBuilder({ specification, mode?, project? })` — validates the given specification against the loaded model (subset semantics — every declared kind/tag/metadata key must exist) and returns a Builder typed by it (`Builder<Types.FromSpecification<Spec>>`), replacing the unchecked `as unknown as Builder<...>` cast. Backed by the new `assertSpecificationCompatible` helper exported from `@likec4/core/builder`.
  - `LikeC4.toDSL(project?)` — renders the parsed model back to `.c4` DSL source via `@likec4/generators/likec4`.
  - `writeDSL(likec4, targetDir, options?)` — Node-only helper exported from `likec4` (and `@likec4/language-services/node`) that writes the rendered DSL to disk.

  The DSL round-trip is intentionally LOSSY: comments, source positions and original formatting are not preserved.

### Patch Changes

- [#3094](https://github.com/likec4/likec4/pull/3094) [`b67f2b4`](https://github.com/likec4/likec4/commit/b67f2b432b89e78ac3cdfef7618612821b49d341) Thanks [@ckeller42](https://github.com/ckeller42)! - Keep generated `dot`, `d2`, `mermaid`, and `plantuml` files inside the requested output directory when views come from external include paths.

- [#3097](https://github.com/likec4/likec4/pull/3097) [`a862f7f`](https://github.com/likec4/likec4/commit/a862f7f72ab63e635881eb0c5bb1ceab5296df6f) Thanks [@ckeller42](https://github.com/ckeller42)! - Stop stdio MCP servers when the client closes stdin so file watchers are cleaned up instead of leaving orphaned processes.

- Updated dependencies [[`76ef007`](https://github.com/likec4/likec4/commit/76ef007fd2fb0c6d52cedcdb3ef048a9f2a624c4), [`0994577`](https://github.com/likec4/likec4/commit/09945775fb0c4c64b79eae6f17ee0abce92ef8f1), [`9b9727f`](https://github.com/likec4/likec4/commit/9b9727fcd1201296c4d7e09f7446edd38669328a), [`d0a05fe`](https://github.com/likec4/likec4/commit/d0a05fe8e29105444762542c78c9861a13bfaff0), [`1814846`](https://github.com/likec4/likec4/commit/1814846f629971cec2a392222ab00c42abea47ed), [`061e687`](https://github.com/likec4/likec4/commit/061e6872ee80b1381d3ec047663a22d1ebe6bab5)]:
  - @likec4/core@1.59.0
  - @likec4/icons@1.46.4

## 1.57.1

### Patch Changes

- [#3032](https://github.com/likec4/likec4/pull/3032) [`5cd3a43`](https://github.com/likec4/likec4/commit/5cd3a43269962d36d635d11c780f6a09a96b524d) Thanks [@davydkov](https://github.com/davydkov)! - Fix `export png`/`export jpg` failing in the Docker image with `browserType.launch: Executable doesn't exist`. The bundled Playwright and the installed Chromium browsers are now kept in sync. Fixes [#2961](https://github.com/likec4/likec4/issues/2961)

- [#3030](https://github.com/likec4/likec4/pull/3030) [`55dc799`](https://github.com/likec4/likec4/commit/55dc79971ca2fcb60a776399f0d624e2b0a42ca0) Thanks [@MichaelMcCodington](https://github.com/MichaelMcCodington)! - Fix favicon 404 in `likec4 build --output-single-file`. The single-file build inlines JS/CSS but left the favicon `<link rel="icon">` as an external reference to a hashed asset, which the post-build cleanup then removed — leaving a dangling reference that 404s wherever the standalone HTML is served. The favicon is now inlined as a base64 data URI before cleanup, so the single HTML file stays self-contained. Only `--output-single-file` is affected; the regular multi-file build is unchanged.

- Updated dependencies [[`f2c0b57`](https://github.com/likec4/likec4/commit/f2c0b57485e912e85a986d5f89408a6039538ecc), [`8ad28c7`](https://github.com/likec4/likec4/commit/8ad28c777c76f294483c352180c7e3ea037eddfd), [`75e1510`](https://github.com/likec4/likec4/commit/75e1510def804bf9931bf222b03d1034e1181d04)]:
  - @likec4/core@1.57.1
  - @likec4/icons@1.46.4

## 1.57.0

### Minor Changes

- [#2968](https://github.com/likec4/likec4/pull/2968) [`590864d`](https://github.com/likec4/likec4/commit/590864db3d43c3657eb5736831f95643245cd600) Thanks [@farhan523](https://github.com/farhan523)! - Add `--public` option (alias `--public-dir`) to `likec4 build` and `likec4 start` for specifying a directory that Vite serves and copies as-is into the output (Vite's `publicDir`). Files in this directory are preserved in the build output, including when `--output-single-file` is used. Resolves [#1941](https://github.com/likec4/likec4/issues/1941).

- [#2935](https://github.com/likec4/likec4/pull/2935) [`35ba3f6`](https://github.com/likec4/likec4/commit/35ba3f637e45fc1072646f646b3442b3235cc29d) Thanks [@Kiiv](https://github.com/Kiiv)! - feat: add `includeAncestors` property to deployment views to include all ancestors of visible nodes. Fix https://github.com/likec4/likec4/issues/1483

### Patch Changes

- [#2971](https://github.com/likec4/likec4/pull/2971) [`3e0d071`](https://github.com/likec4/likec4/commit/3e0d071a7b080fac7f19656f52dabde5338a73d3) Thanks [@farhan523](https://github.com/farhan523)! - Add `--allowed-host` option to `likec4 start` (`serve` / `dev`) for scoping which hostnames are allowed to access the dev server (Vite's `server.allowedHosts`). Can be repeated. When omitted, all hosts are allowed (current behaviour). Resolves [#1650](https://github.com/likec4/likec4/issues/1650).

- [#2950](https://github.com/likec4/likec4/pull/2950) [`dcbf674`](https://github.com/likec4/likec4/commit/dcbf6745b9804be7de82a88ed7a78c19986c524d) Thanks [@ckeller42](https://github.com/ckeller42)! - Add `--description` to PNG and JPEG exports to include the view title and Markdown description in generated images.

- [#2950](https://github.com/likec4/likec4/pull/2950) [`dcbf674`](https://github.com/likec4/likec4/commit/dcbf6745b9804be7de82a88ed7a78c19986c524d) Thanks [@ckeller42](https://github.com/ckeller42)! - Add `--notation` to PNG and JPEG exports to include non-overlapping view notation in generated images.

- [#2952](https://github.com/likec4/likec4/pull/2952) [`0a1b751`](https://github.com/likec4/likec4/commit/0a1b75166af24dc1024209b276cc984d428b751e) Thanks [@kieronlanning](https://github.com/kieronlanning)! - Fix single-project overview page always showing the CLI `--title` value instead of the `title` from `likec4.config.json`

- [#2969](https://github.com/likec4/likec4/pull/2969) [`116f482`](https://github.com/likec4/likec4/commit/116f482daca0c09c3ae25018a82c06bb0cee355e) Thanks [@ckeller42](https://github.com/ckeller42)! - Fixes [#2962](https://github.com/likec4/likec4/issues/2962) by showing relationship popovers in static embedded views generated with `likec4 build`.

- [`1540465`](https://github.com/likec4/likec4/commit/1540465bc6a5b777d9611e08eba7a015aaa81bf6) Thanks [@davydkov](https://github.com/davydkov)! - Fix css bundling for react/webcomponents (when rendered in shadow root)

- [#2976](https://github.com/likec4/likec4/pull/2976) [`783155b`](https://github.com/likec4/likec4/commit/783155bba49ec60485af2c7f420fbb28e893955c) Thanks [@davydkov](https://github.com/davydkov)! - Drop the `react-shadow` dependency and inline shadow-root rendering directly. Mark `use-sync-external-store` as external to avoid duplicate React internals.

- [#2947](https://github.com/likec4/likec4/pull/2947) [`3726863`](https://github.com/likec4/likec4/commit/3726863ba5cbd3b434f50a7f8f90ccb436c76b03) Thanks [@kieronlanning](https://github.com/kieronlanning)! - Add `--hmr-port` option to the `start` CLI command for specifying the HMR WebSocket port.

  The port can also be set via the `HMR_PORT` environment variable. If neither is provided, a free port is auto-discovered in the range 24678–24690.

- [`2e41ccf`](https://github.com/likec4/likec4/commit/2e41ccf24ad31d40c69cb545f8438db08f40ec89) Thanks [@davydkov](https://github.com/davydkov)! - Fix validation of `browser` property in webcomponent (accepts string values "true"/"false"/"yes"/"no")

  Closes [#2936](https://github.com/likec4/likec4/issues/2936)

- [#2976](https://github.com/likec4/likec4/pull/2976) [`783155b`](https://github.com/likec4/likec4/commit/783155bba49ec60485af2c7f420fbb28e893955c) Thanks [@davydkov](https://github.com/davydkov)! - Chore (contributors): upgrade to pnpm 11.

  `packageManager` is now `pnpm@11.2.2` and `.tool-versions` was bumped accordingly. Workspace overrides, `allowBuilds`, and `patchedDependencies` were moved from the root `package.json` into `pnpm-workspace.yaml` (pnpm 11 layout).

- Updated dependencies [[`311b93d`](https://github.com/likec4/likec4/commit/311b93de360556b9583b901c5ad3d6692b9c9f03), [`35ba3f6`](https://github.com/likec4/likec4/commit/35ba3f637e45fc1072646f646b3442b3235cc29d)]:
  - @likec4/core@1.57.0
  - @likec4/icons@1.46.4

## 1.56.0

### Patch Changes

- [#2904](https://github.com/likec4/likec4/pull/2904) [`935f6bb`](https://github.com/likec4/likec4/commit/935f6bb3fc42b88669bd8af65947a201f8e3d490) Thanks [@davydkov](https://github.com/davydkov)! - Support applying view changes without LSP connection (e.g. in vite-plugin/CLI mode)

- [`ab726ed`](https://github.com/likec4/likec4/commit/ab726eda9ec87b75fd72e056fb5f89ef78fe71e0) Thanks [@davydkov](https://github.com/davydkov)! - Extract web app into a separate `@likec4/spa` package, decoupling it from the CLI for better modularity, faster builds and smaller bundles — resolves [#2689](https://github.com/likec4/likec4/issues/2689)

  The new package also improves DX by eliminating the dependency "magic" that existed in the CLI package

- [#2906](https://github.com/likec4/likec4/pull/2906) [`af34764`](https://github.com/likec4/likec4/commit/af3476421fd8938a897240ad6fd1c70068d1e070) Thanks [@davydkov](https://github.com/davydkov)! - Load icons on demand from CDN instead of bundling all icon components, reducing bundle size. Icons are resolved from local cache, then `@likec4/icons` package, then fetched from `icons.like-c4.dev`.

- [#2921](https://github.com/likec4/likec4/pull/2921) [`5f46082`](https://github.com/likec4/likec4/commit/5f460821526d851ef3bbf8be5a2bd749c2df6a8a) Thanks [@davydkov](https://github.com/davydkov)! - Update Mantine to 9.1.0. The `light` variant of Buttons, Alerts, and ActionIcons now uses solid colors instead of transparency.

- Updated dependencies [[`ace5b2e`](https://github.com/likec4/likec4/commit/ace5b2e5cd261f47bd2e93b6f495e2122ceef16d), [`5f46082`](https://github.com/likec4/likec4/commit/5f460821526d851ef3bbf8be5a2bd749c2df6a8a)]:
  - @likec4/core@1.56.0

## 1.55.1

### Patch Changes

- [#2899](https://github.com/likec4/likec4/pull/2899) [`6933db3`](https://github.com/likec4/likec4/commit/6933db38add4067619a16ddebc48f7666df01e87) Thanks [@copilot-swe-agent](https://github.com/apps/copilot-swe-agent)! - Add JPEG export support for architecture diagrams:

  - New "Export as .jpg" option in the web UI Export menu
  - New `likec4 export jpg` CLI command with `--quality` option (1–100, default 80)
  - JPEG export renders with a solid background (adapts to light/dark theme), making it convenient for pasting into documents and chats

  Resolves [#2892](https://github.com/likec4/likec4/issues/2892)

- Updated dependencies []:
  - @likec4/core@1.55.1

## 1.55.0

### Minor Changes

- [#2874](https://github.com/likec4/likec4/pull/2874) [`54e8435`](https://github.com/likec4/likec4/commit/54e8435a0f9e888f72fe2fcbe1dfe1f72c155dd6) Thanks [@ckeller42](https://github.com/ckeller42)! - Add `--theme` option to `likec4 build` command to set the default color scheme (light/dark) for the generated static website

### Patch Changes

- [#2828](https://github.com/likec4/likec4/pull/2828) [`75fa6d2`](https://github.com/likec4/likec4/commit/75fa6d2b066b42970892bfc8fac407618af160e3) Thanks [@sraphaz](https://github.com/sraphaz)! - - MCP README: clarify MCP vs LeanIX bridge and Draw.io `--profile leanix`.

  - LikeC4 DSL Agent Skill: LeanIX + Draw.io reference (`bridge-leanix-drawio.md`), CLI reference (`cli.md`), and `SKILL.md` alignment.
  - AGENTS.md: pointers for agent-facing docs and the LeanIX bridge workflow.

- [#2877](https://github.com/likec4/likec4/pull/2877) [`51adb85`](https://github.com/likec4/likec4/commit/51adb85ad1097cdd4c95f9082533c8b33b124a42) Thanks [@davydkov](https://github.com/davydkov)! - Extract MCP server and tools to `@likec4/mcp` package. This will allow us to reuse MCP server and tools in other projects, and also will make the codebase cleaner and more modular.

- Updated dependencies [[`6b87578`](https://github.com/likec4/likec4/commit/6b87578486c821fdc1060d69867a10f3c7e6ca9b), [`f684e2f`](https://github.com/likec4/likec4/commit/f684e2fb59745fe62ac2b43c68f1e453ab884cc8), [`347b48f`](https://github.com/likec4/likec4/commit/347b48f7bb67e0a480e231d57c4feeca09b32383), [`9834ebb`](https://github.com/likec4/likec4/commit/9834ebbfa32bdcb40710aac9038839e9da70031e), [`c0048b6`](https://github.com/likec4/likec4/commit/c0048b6ca156508c893e072dfbf9d75bbe4dd8ad)]:
  - @likec4/core@1.55.0

## 1.54.0

### Patch Changes

- [#2832](https://github.com/likec4/likec4/pull/2832) [`302f020`](https://github.com/likec4/likec4/commit/302f020e4e892d94159255a876da0119f9c8d9c9) Thanks [@davydkov](https://github.com/davydkov)! - Add `list-icons` CLI command to list all available built-in icons with `--format text|json` and `--group` filter options

- [#2782](https://github.com/likec4/likec4/pull/2782) [`d0f38c7`](https://github.com/likec4/likec4/commit/d0f38c7422a4b46879ab744e514ea4d70f546e05) Thanks [@davydkov](https://github.com/davydkov)! - Add LikeC4 DSL Agent Skill enabling AI agents to write correct LikeC4 code without hallucinating syntax, resolves [#2636](https://github.com/likec4/likec4/issues/2636)

  To install LikeC4 skills into any project:

  ```bash
  npx skills add https://likec4.dev/
  ```

- [#2831](https://github.com/likec4/likec4/pull/2831) [`b442a71`](https://github.com/likec4/likec4/commit/b442a71cb4ae9614eecd472f36c43faabc793099) Thanks [@sraphaz](https://github.com/sraphaz)! - Harden `likec4:icons` virtual module literals for CodeQL (embedded dynamic `import`). Raise floors for transitive dependencies via root `pnpm.overrides` (lodash, path-to-regexp, picomatch, brace-expansion, bn.js, yaml, smol-toml, ajv, crypto-browserify chain, etc.).

- Updated dependencies []:
  - @likec4/core@1.54.0

## 1.53.0

### Minor Changes

- [#2768](https://github.com/likec4/likec4/pull/2768) [`cf5acbc`](https://github.com/likec4/likec4/commit/cf5acbcb8410cd66342e39a490fcfd9d91619916) Thanks [@sraphaz](https://github.com/sraphaz)! - feat(leanix-bridge): Phase 2 & 3, CLI, tooling docs (Draw.io + CLI)

  **@likec4/leanix-bridge**

  - Phase 2: `fetchLeanixInventorySnapshot`, `reconcileInventoryWithManifest` (inbound)
  - Phase 3: `buildDriftReport`, `impactReportFromSyncPlan`, `generateAdrFromReconciliation`, `generateAdrFromDriftReport`, `runGovernanceChecks`
  - Refactors: sync-to-leanix, to-bridge-manifest, to-leanix-inventory-dry-run, report, leanix-api-client, drawio-leanix-roundtrip

  **likec4 (CLI)**

  - `gen leanix-inventory-snapshot`, `gen leanix-reconcile`; `sync leanix` (dry-run / apply)
  - Shared LeanIX API client for snapshot and sync

  **@likec4/docs-astro**

  - Draw.io: Export profiles (default / leanix), bridge-managed metadata
  - CLI: `--profile` option for Export to DrawIO

  **@likec4/generators**

  - Parse Draw.io: compatibility with bridge-managed metadata

### Patch Changes

- [#2785](https://github.com/likec4/likec4/pull/2785) [`eddfe46`](https://github.com/likec4/likec4/commit/eddfe462b49d8dd598db443259bc2ba0820b76f1) Thanks [@davydkov](https://github.com/davydkov)! - Fix logger initialization defaults and environment detection

- [#2790](https://github.com/likec4/likec4/pull/2790) [`9a3fa0b`](https://github.com/likec4/likec4/commit/9a3fa0bfd78dfbbd0fa9b26f2f872445c5b9ddcf) Thanks [@davydkov](https://github.com/davydkov)! - Improve `likec4 validate` CLI command:

  - Fix exit code (now properly exits with 1 on validation failure)
  - Add `--json` flag for structured JSON output
  - Add `--file` flag to filter errors to specific files
  - Add `--no-layout` flag to skip layout drift checks
  - Add success/failure summary messages
  - Add `--project` support for multi-project workspaces

- [#2733](https://github.com/likec4/likec4/pull/2733) [`22cde07`](https://github.com/likec4/likec4/commit/22cde07331a7d375d30c1220a1603576e8438735) Thanks [@purple52](https://github.com/purple52)! - Add `landingPage` configuration option to control the landing page behavior:

  - `redirect: true` to skip the landing page and go directly to the index view
  - `include` / `exclude` selectors to filter which views appear in the landing page grid

- [#2746](https://github.com/likec4/likec4/pull/2746) [`bb95d5a`](https://github.com/likec4/likec4/commit/bb95d5a601f630b0d8deb73ac4e83191b00a33c1) Thanks [@sraphaz](https://github.com/sraphaz)! - LeanIX bridge (dry-run) and Draw.io bridge-managed export profile

  **@likec4/leanix-bridge (new package)**

  - Identity manifest and LeanIX-shaped dry-run artifacts (no live sync)
  - Pure functions: `toBridgeManifest`, `toLeanixInventoryDryRun`, `toReport`
  - Configurable mapping (kinds → fact sheet types, relation kinds → relation types)
  - Outputs: manifest.json, leanix-dry-run.json, report.json
  - Use via custom generator; see package README

  **@likec4/generators**

  - Draw.io export profile `leanix`: adds bridge-managed metadata (bridgeManaged, likec4Id, likec4Kind, likec4ViewId, likec4ProjectId, likec4RelationId, optional leanixFactSheetType) for round-trip and LeanIX interoperability
  - New options: `profile`, `projectId`, `leanixFactSheetTypeByKind`
  - Export type `DrawioExportProfile`

  **likec4**

  - CLI: `likec4 export drawio --profile leanix` to emit bridge-managed .drawio files

- Updated dependencies [[`39df42e`](https://github.com/likec4/likec4/commit/39df42e69d11a74cfbda94258321860d9437a3f7)]:
  - @likec4/core@1.53.0

## 1.52.0

### Minor Changes

- [#2667](https://github.com/likec4/likec4/pull/2667) [`2c6a43d`](https://github.com/likec4/likec4/commit/2c6a43da4552dbd40473effba65c7b04e165a7f3) Thanks [@m9810223](https://github.com/m9810223)! - Add `likec4 format` (alias `fmt`) CLI command for formatting `.c4` source files

  - `@likec4/language-server` — add `format()` method to `LikeC4LanguageServices` with `projectIds`/`documentUris` filtering and LSP formatting options
  - `@likec4/language-services` — add `format()` method to `LikeC4` facade, translating project name strings to `ProjectId`
  - `likec4` — add `format` CLI command with `--check` mode for CI, `--project` and `--files` filtering

### Patch Changes

- [#2705](https://github.com/likec4/likec4/pull/2705) [`4d579d6`](https://github.com/likec4/likec4/commit/4d579d6990bd3f59fb8420d2adb0e246fd9dfdcc) Thanks [@davydkov](https://github.com/davydkov)! - Disable implicit views by default. Auto-generated scoped views for elements without explicit views are no longer created unless `"implicitViews": true` is set in the project config. To restore the previous behavior, add `"implicitViews": true` to your `likec4.json` configuration.

- [#2731](https://github.com/likec4/likec4/pull/2731) [`7e0ac9b`](https://github.com/likec4/likec4/commit/7e0ac9bf1b61831287d444643230bb6196498a92) Thanks [@davydkov](https://github.com/davydkov)! - Add `--output` alias to all `likec4 gen` subcommands for consistency with `build` and `export` commands. Fixes [#2706](https://github.com/likec4/likec4/issues/2706)

- [#2665](https://github.com/likec4/likec4/pull/2665) [`6257147`](https://github.com/likec4/likec4/commit/6257147265d69972b4b4f2dc472d0b58a03bc607) Thanks [@ckeller42](https://github.com/ckeller42)! - Add search bar, navigation drawer, and theme toggle to overview page

  - Search for elements and views directly from the overview page via visible search bar or ⌘K
  - Browse all diagrams through sidebar navigation drawer with file/folder/list grouping
  - Toggle dark/light mode from the overview header
  - Navigate from search results to a diagram view with element focus

  Fixes [#1679](https://github.com/likec4/likec4/issues/1679)

- Updated dependencies [[`bc47423`](https://github.com/likec4/likec4/commit/bc474235cf31a7d42e8c4f25328a698bb7edefe3)]:
  - @likec4/core@1.52.0

## 1.51.0

### Minor Changes

- [#2645](https://github.com/likec4/likec4/pull/2645) [`225d1a7`](https://github.com/likec4/likec4/commit/225d1a7163c6b6d8e50b0168be34679d4b52c537) Thanks [@m9810223](https://github.com/m9810223)! - Use MantineProvider's `forceColorScheme` for the `?theme=` URL parameter instead of `setColorScheme`.

  Theme preferences specified via the URL are no longer persisted to localStorage — the forced
  color scheme applies only while the `?theme=` parameter is present in the URL.

  The `theme` search param default changed from `'auto'` to `undefined`; the parameter is now
  optional and omitted from URLs when not explicitly set.

### Patch Changes

- [#2681](https://github.com/likec4/likec4/pull/2681) [`70e0f7d`](https://github.com/likec4/likec4/commit/70e0f7db20c0945d37a6b2f77ad9722abf4706ce) Thanks [@davydkov](https://github.com/davydkov)! - Add `likec4 lsp` CLI command to start the LikeC4 language server

- Updated dependencies []:
  - @likec4/core@1.51.0

## 1.50.0

### Patch Changes

- [#2630](https://github.com/likec4/likec4/pull/2630) [`68ab5f6`](https://github.com/likec4/likec4/commit/68ab5f6652b43f2f6e52fd3cd2736cdc3672e3cf) Thanks [@sraphaz](https://github.com/sraphaz)! - Draw.io: CLI --roundtrip, Playground E2E, DrawioContextMenu getSourceContent

  - **CLI:** `likec4 export drawio --roundtrip` reads all `.c4`/`.likec4` files in the workspace, parses round-trip comment blocks (layout, stroke colors/widths, edge waypoints), and applies them when generating each view's `.drawio` file.
  - **Docs:** CLI reference updated with `--roundtrip` and `--all-in-one` options.
  - **Playground:** `DrawioContextMenu` component accepts optional `getSourceContent` for round-trip export when used outside the provider.
  - **E2E:** New Playwright config and test for Draw.io context menu in the Playground (`pnpm test:playground` from e2e/).

- [#2639](https://github.com/likec4/likec4/pull/2639) [`871f134`](https://github.com/likec4/likec4/commit/871f134911d3a1313c62fb002f2834e94dc305d0) Thanks [@davydkov](https://github.com/davydkov)! - Enable "Export to Draw.io" in the app's export menu — opens app.diagrams.net with the current diagram pre-loaded

- [#2630](https://github.com/likec4/likec4/pull/2630) [`68ab5f6`](https://github.com/likec4/likec4/commit/68ab5f6652b43f2f6e52fd3cd2736cdc3672e3cf) Thanks [@sraphaz](https://github.com/sraphaz)! - Draw.io export alignment; cross-platform postpack; language-server worker.

  - **Draw.io export:** Generators and CLI export views to Draw.io (.drawio); round-trip comment blocks (layout, stroke, waypoints) and postpack behavior only. No import/parser in this PR.
  - **Postpack:** `likec4ops postpack` copies packed tgz to package.tgz (cross-platform); all packages use it instead of `cp` so pack/lint:package works on Windows.
  - **Language-server:** Safe error stringification in browser worker for oxlint.

- Updated dependencies [[`fe468d8`](https://github.com/likec4/likec4/commit/fe468d830544e6f0051ea2203ab137d46932d11e)]:
  - @likec4/core@1.50.0

## 1.49.0

### Patch Changes

- [#2616](https://github.com/likec4/likec4/pull/2616) [`4a7c01c`](https://github.com/likec4/likec4/commit/4a7c01c9ee1e2d006f9002b0fed79cb5fdda9a6f) Thanks [@davydkov](https://github.com/davydkov)! - Add new `component` element shape

- [#2620](https://github.com/likec4/likec4/pull/2620) [`39447c5`](https://github.com/likec4/likec4/commit/39447c5f59ce2466cc7a01f7bc5aaef4cb6fcb45) Thanks [@davydkov](https://github.com/davydkov)! - Internal restructuring for better maintainability:

  - `@likec4/language-services` - for cross-platform language services initialization
  - `@likec4/react` - bundled version of `@likec4/diagram`
  - `@likec4/vite-plugin` - to separate concerns

- [`f42c046`](https://github.com/likec4/likec4/commit/f42c046cd4bf1a3f4037cb2020268e729f018300) Thanks [@davydkov](https://github.com/davydkov)! - Add review drifts feature to the compare panel, highlight drifts in the diagram and add drifts summary panel.

- Updated dependencies [[`f42c046`](https://github.com/likec4/likec4/commit/f42c046cd4bf1a3f4037cb2020268e729f018300), [`507bab3`](https://github.com/likec4/likec4/commit/507bab30cf9e30450cedfc4b27f67718a387b2e7), [`e10ea04`](https://github.com/likec4/likec4/commit/e10ea04bd2119b83cbd4c625640e63cd6e3f2e96), [`731a6cb`](https://github.com/likec4/likec4/commit/731a6cb278ef6bc06280bf1ba3b2d8f79c7d7fe6)]:
  - @likec4/core@1.49.0

## 1.48.0

### Minor Changes

- [`cd71c00`](https://github.com/likec4/likec4/commit/cd71c00a36cfe3a065a578befe87f6b1d2d26a6d) Thanks [@ckeller42](https://github.com/ckeller42)! - Direct links to Relationship Views, thanks to @ckeller42 in [#2547](https://github.com/ckeller/likec4/pull/2547)

### Patch Changes

- [`ee4cdc2`](https://github.com/likec4/likec4/commit/ee4cdc29db81fddc54b401a8af954a352fdbb142) Thanks [@davydkov](https://github.com/davydkov)! - Enable D2/DOT/MMD/PUML pages when viewing multiple projects.
  Improve export page behavior.

- [`ec06c45`](https://github.com/likec4/likec4/commit/ec06c4530ef92bf466a54764d21dccad7c50cb59) Thanks [@davydkov](https://github.com/davydkov)! - Fix export to PNG of sequence diagrams, closes [#2532](https://github.com/likec4/likec4/issues/2532)

- [`6ab5089`](https://github.com/likec4/likec4/commit/6ab5089fc2c1ce472fa5f5a471061056676e5546) Thanks [@davydkov](https://github.com/davydkov)! - Improved font loading performance by migrating to variable fonts and enhanced diagram bounds calculation with better edge handling

- Updated dependencies [[`c333592`](https://github.com/likec4/likec4/commit/c333592b6342dc4a726864e970c8056bc65fafa8), [`68c6bf2`](https://github.com/likec4/likec4/commit/68c6bf286536e39ec316db906a425e2bfc852a83), [`9aa59c8`](https://github.com/likec4/likec4/commit/9aa59c81f40ac948b32842a265bfdfe48d21bddf), [`c186a08`](https://github.com/likec4/likec4/commit/c186a082c6fbb26d2b5169a9c28ca51e540622f6), [`6677d12`](https://github.com/likec4/likec4/commit/6677d124aaf6c45fb1456ce66a5c538634fe5fa0), [`c12f7a1`](https://github.com/likec4/likec4/commit/c12f7a108c19418403f5afc0c06c1e25565f6bf2), [`6ab5089`](https://github.com/likec4/likec4/commit/6ab5089fc2c1ce472fa5f5a471061056676e5546)]:
  - @likec4/core@1.48.0

## 1.47.0

### Patch Changes

- [`be5326a`](https://github.com/likec4/likec4/commit/be5326a029c4f295cdd2bcf34dfa4a928dd9b948) Thanks [@davydkov](https://github.com/davydkov)! - Updated MCP SDK

- [#2520](https://github.com/likec4/likec4/pull/2520) [`37f2777`](https://github.com/likec4/likec4/commit/37f27773e68cd28484930cd07f0e02ca36ac4532) Thanks [@davydkov](https://github.com/davydkov)! - Export to json format supports multiple projects, plus:

  - Added `--pretty` option for exporting indented JSON
  - Added `--skip-layout` option to skip layouts and return only computed models

- Updated dependencies [[`dbaae67`](https://github.com/likec4/likec4/commit/dbaae67a2f00b6cacf1a0391cd8132b1d5f0e2ee), [`de2b294`](https://github.com/likec4/likec4/commit/de2b2942322f1a1b0ce4822e40c997ba3fff9e15), [`5e38c9b`](https://github.com/likec4/likec4/commit/5e38c9b2fced5fc43aee0326204a443d889a9d37)]:
  - @likec4/core@1.47.0

## 1.46.4

### Patch Changes

- Updated dependencies []:
  - @likec4/core@1.46.4

## 1.46.3

### Patch Changes

- [#2495](https://github.com/likec4/likec4/pull/2495) [`faa3b86`](https://github.com/likec4/likec4/commit/faa3b86ac9a44d179e637ef65474410bd5f23524) Thanks [@davydkov](https://github.com/davydkov)! - Fallback to the first project in vite plugin, if `projectId` is not found, instead of erroring out. Closes [#2472](https://github.com/like-c4/likec4/issues/2472)

- Updated dependencies []:
  - @likec4/core@1.46.3

## 1.46.2

### Patch Changes

- Updated dependencies [[`9c5779d`](https://github.com/likec4/likec4/commit/9c5779d872d8de353adf706d1a0edbbcd8bb9671)]:
  - @likec4/core@1.46.2
