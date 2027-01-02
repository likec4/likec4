# likec4-vscode

## 1.62.1

### Patch Changes

- [`e4d3e87`](https://github.com/likec4/likec4/commit/e4d3e877b8633945d34de8eb8eb19b5de4d68d5b) Thanks [@davydkov](https://github.com/davydkov)! - "Copy as PNG" is easier to find: added the "copy png" code lens above views, and the command to the "…" menu of the preview.

- [#3750](https://github.com/likec4/likec4/pull/3750) [`fcdcc80`](https://github.com/likec4/likec4/commit/fcdcc801883221db8ad209fbc380fde53483cbcd) Thanks [@barust-a](https://github.com/barust-a)! - `likec4 export png` and `export jpg` use the `variant` of each dynamic view when neither `--seq` nor `--no-seq` is given. A view with `variant sequence` was exported as a diagram. "Copy as PNG" and "Save as PNG" in VS Code do the same.

- [#3697](https://github.com/likec4/likec4/pull/3697) [`a718bc5`](https://github.com/likec4/likec4/commit/a718bc5d8360ee55822c7e03b6116d8546921030) Thanks [@flaviomartil](https://github.com/flaviomartil)! - Tags no longer have to be declared in the specification upfront. Using a tag that is not declared yet, for example `#deprecated` on an element, declares it inline and adds it to the specification. Declare tags in the specification when you need to assign them a color; a specification declaration takes precedence over inline uses.

- [`f47e22d`](https://github.com/likec4/likec4/commit/f47e22d41d2e6f53bde432b6386b83a557415645) Thanks [@davydkov](https://github.com/davydkov)! - "Copy as PNG" and "Save as PNG" offer to install the browser when Playwright does not have it, instead of showing the output of the command.

- [#3563](https://github.com/likec4/likec4/pull/3563) [`b664a1e`](https://github.com/likec4/likec4/commit/b664a1e30110c490999414ca9fd25058ef5b0bd1) Thanks [@amandomv](https://github.com/amandomv)! - Style relationships by tag or kind in element views, see [#1234](https://github.com/likec4/likec4/issues/1234): `style relationship.tag = #critical { color red }` or `style relationship.kind = async { line dotted }`, inside a view or in the `views` block to cover every element view in it. Several targets can share one rule, separated by commas, and `!=` matches the relationships without the tag or kind.

- [`9bd0846`](https://github.com/likec4/likec4/commit/9bd0846d57444b11494e0d49406ba361df4d60d4) Thanks [@davydkov](https://github.com/davydkov)! - The VSCode extension keeps computed layouts on disk: they are available after a restart, and the editor, the MCP server and PNG export do not compute the same layouts again.

## 1.62.0

### Patch Changes

- [#3630](https://github.com/likec4/likec4/pull/3630) [`8e14d01`](https://github.com/likec4/likec4/commit/8e14d01f06d4323b5a0339d4223a77981c3df41c) Thanks [@hanoii](https://github.com/hanoii)! - Add an optional third number to `autoLayout` that sets the space between top-level compounds, `autoLayout TopBottom 120 110 150`. A compound is an element shown with its children, a deployment node with its children, or a group. The space applies next to other compounds and elements on the same level, in element, dynamic and deployment views; compounds nested in another compound keep their spacing. Views without it keep their layout. Changing the layout direction or spacing in the diagram keeps a compound distance written in the source.

- [#3673](https://github.com/likec4/likec4/pull/3673) [`f7228e8`](https://github.com/likec4/likec4/commit/f7228e8f5114e2f995c4349bc5e38677042fb10a) Thanks [@amandomv](https://github.com/amandomv)! - Element kinds in `specification` can define `metadata`. Every element of the kind gets it, and the element's own metadata wins key by key, also in models made with the `Builder`. Generating DSL from the model writes the metadata on the kind.

- [#3655](https://github.com/likec4/likec4/pull/3655) [`30c84de`](https://github.com/likec4/likec4/commit/30c84de117b5516dd6855bd39d51d51e109d4681) Thanks [@amandomv](https://github.com/amandomv)! - `extend` can set `description`, `summary` and `technology` of an element, and `description` and `technology` of a relationship, when they do not have them yet. Setting a field that the element or relationship already defines, or that another `extend` sets, is a validation error. A value that comes from the element or relationship kind is a default, and `extend` replaces it.
  
  Relationship `extend` now also matches a relationship whose title comes from its kind, so its tags, links and metadata are no longer dropped.

- [#3643](https://github.com/likec4/likec4/pull/3643) [`d48102b`](https://github.com/likec4/likec4/commit/d48102bdd185ccd5a384d9eda5cc1be6940b1e03) Thanks [@davydkov](https://github.com/davydkov)! - **Save as PNG** and **Copy as PNG** keep the LikeC4 CLI and browser open between exports, so the next diagram does not pay for startup again. `likec4.export.sessionTimeout` sets how many minutes to keep them (default 10). `0` closes the process after every export.
  
  The session client also resolves whether the LikeC4 CLI is installed in a project. The VS Code extension and the CLI share it, and it starts the project's own binary when one is installed.
  
  `likec4 export png --session` serves those repeated captures: one Vite server, one browser, and a JSON request per view on stdin. Each request chooses PNG or JPEG, so one session can serve both. The process exits when stdin closes or `--idle-timeout` elapses.
  
  `LikeC4.syncDocumentsFromDisk()` re-reads workspace sources from disk and returns a revision that changes when a document changes, so a long-lived process can capture what was just saved.

- [#3710](https://github.com/likec4/likec4/pull/3710) [`3b7a882`](https://github.com/likec4/likec4/commit/3b7a882997f2c4feee4912305f11429832895d8d) Thanks [@davydkov](https://github.com/davydkov)! - The extension requires VS Code 1.107 or newer. This also applies to the editors based on VS Code.

- [#3710](https://github.com/likec4/likec4/pull/3710) [`3b7a882`](https://github.com/likec4/likec4/commit/3b7a882997f2c4feee4912305f11429832895d8d) Thanks [@davydkov](https://github.com/davydkov)! - The extension runs the language server and the MCP server with Node.js bundled with the IDE, so Node.js does not have to be installed. If the bundled version is older than 24, the extension uses `node` from PATH. If there is no suitable Node.js, it shows the versions it found and suggests installing a newer one. `likec4.node.path` still takes precedence.

## 1.61.1

### Patch Changes

- [#3584](https://github.com/likec4/likec4/pull/3584) [`0961aef`](https://github.com/likec4/likec4/commit/0961aef10f3b50880103f860435652e6cca84647) Thanks [@gregoreficint](https://github.com/gregoreficint)! - **Copy as PNG** and **Save as PNG** can include the view notation (legend): turn on `likec4.export.notation.enabled`, and choose its corner with `likec4.export.notation.position` and its labels with `likec4.export.notation.text`.

- [#3584](https://github.com/likec4/likec4/pull/3584) [`0961aef`](https://github.com/likec4/likec4/commit/0961aef10f3b50880103f860435652e6cca84647) Thanks [@gregoreficint](https://github.com/gregoreficint)! - Changing a LikeC4 setting no longer restarts the language server, unless it is `likec4.exclude`.

## 1.61.0

### Patch Changes

- [#3496](https://github.com/likec4/likec4/pull/3496) [`615a6d1`](https://github.com/likec4/likec4/commit/615a6d194299331fe361ae52087e638b590389a7) Thanks [@davydkov](https://github.com/davydkov)! - TypeScript and JavaScript project configs (`likec4.config.ts`, `.mts`, `.cts`, `.mjs`, `.cjs`, `.js`) are no longer experimental. They are now loaded with [jiti](https://github.com/unjs/jiti) instead of esbuild: loading no longer writes temporary `*.bundled_*.mjs` files next to your config, the VSCode extension loads configs faster and is smaller, and `esbuild` is no longer installed with `likec4`, `@likec4/lsp` and `@likec4/mcp`. If you use `@likec4/config` or `@likec4/language-server` directly, install `jiti` instead of `bundle-require` and `esbuild` to load non-JSON configs.
  
  Fixed: changes to a project config (for example, title or styles) were not applied to the model until the project files were edited.

- [`e3d12de`](https://github.com/likec4/likec4/commit/e3d12deba102c952f9611529f058af3c122fe85f) Thanks [@davydkov](https://github.com/davydkov)! - Fix the MCP view rendering app failing to load its assets when the MCP server runs from the VS Code extension.

- [#3491](https://github.com/likec4/likec4/pull/3491) [`3a4bb8b`](https://github.com/likec4/likec4/commit/3a4bb8bd62ff1ce2af560d6280622cd5908395c6) Thanks [@davydkov](https://github.com/davydkov)! - Link to elements and views from Markdown values: `[[cloud.api]]`, `[[cloud.api|label]]` and `[[view:index]]`. In the editor, typing `[[` suggests elements and views of the project, links are highlighted, broken links and unknown prefixes get a warning, and go to definition (Ctrl+click, F12) jumps to the element or view. Inside tables, write the label separator as `\\|`; a literal `[[` is written as `\\[[`.
  
  Implements [#2804](https://github.com/likec4/likec4/issues/2804).

- [#3504](https://github.com/likec4/likec4/pull/3504) [`3cce820`](https://github.com/likec4/likec4/commit/3cce820fadd11839d6bd745cf611722085558065) Thanks [@davydkov](https://github.com/davydkov)! - Smaller bundles: the unused brotli decoder (~490KB) is no longer bundled with the text measurement.

- [#3544](https://github.com/likec4/likec4/pull/3544) [`45c55d9`](https://github.com/likec4/likec4/commit/45c55d952e811bacb2fc6572be7dbb1f37d19e1d) Thanks [@davydkov](https://github.com/davydkov)! - Copy the current diagram preview as a PNG from the preview context menu (uses the same Playwright export path as `likec4 export png`).

- [#3559](https://github.com/likec4/likec4/pull/3559) [`2d016d8`](https://github.com/likec4/likec4/commit/2d016d8d91d1eb2d9514c6962de8a57965e6cb1a) Thanks [@davydkov](https://github.com/davydkov)! - Copy as PNG and Save as PNG now use the `likec4` package installed in the exported project (including nested monorepo packages and Yarn PnP), and the new `likec4.cli.path` setting points them to a specific CLI. When the CLI is missing, the error offers to install it with your package manager.

- [#3546](https://github.com/likec4/likec4/pull/3546) [`74005d3`](https://github.com/likec4/likec4/commit/74005d3269b8b73b22800bf24d92bfacbcf96889) Thanks [@davydkov](https://github.com/davydkov)! - Save a view as PNG from the CodeLens next to open preview (and from the command palette).

- [`e3d12de`](https://github.com/likec4/likec4/commit/e3d12deba102c952f9611529f058af3c122fe85f) Thanks [@davydkov](https://github.com/davydkov)! - The language server now watches project configs, manual layout snapshots and description files itself, using file change notifications from the editor. Any LSP client gets these updates, not only VS Code, and the CLI and Vite plugin handle changes the same way.
  
  - A changed description file (`descriptionFile`) updates the model in the editor.
  - Deleting, moving or copying a folder updates the documents inside it, removes its manual layouts, and reloads the projects it contained.
  - Saving a project config without actual changes (whitespace, comments) no longer rebuilds the project.
  - Applying model edits no longer fails in the browser (VS Code for the Web).
  
  `DidChangeSnapshotNotification` is removed from the language server protocol, the server no longer needs it.

## 1.60.0

### Patch Changes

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

## 1.59.4

### Patch Changes

- [#3228](https://github.com/likec4/likec4/pull/3228) [`4caa142`](https://github.com/likec4/likec4/commit/4caa14264512d852e2ec115b99abbf4fd51d6abc) Thanks [@MandarinOptimizer](https://github.com/MandarinOptimizer)! - Honor editor workspace exclusions before traversing folders during project and model discovery, avoiding unnecessary scans of excluded generated files and runtime storage.

- [#3220](https://github.com/likec4/likec4/pull/3220) [`bbf575a`](https://github.com/likec4/likec4/commit/bbf575a2b0649a202622899fd6de95d3c4e61273) Thanks [@ckeller42](https://github.com/ckeller42)! - Load Bootstrap icons in the VS Code preview through the extension host. The webview does not fetch Bootstrap SVG files from the CDN.

- [#3220](https://github.com/likec4/likec4/pull/3220) [`bbf575a`](https://github.com/likec4/likec4/commit/bbf575a2b0649a202622899fd6de95d3c4e61273) Thanks [@ckeller42](https://github.com/ckeller42)! - Allow inline style attributes in the VS Code webview CSP so configured Bootstrap icon colors can apply.

- [`f0f3ec6`](https://github.com/likec4/likec4/commit/f0f3ec65212ff0bd0e7d2849d11bebeeeb070c90) Thanks [@davydkov](https://github.com/davydkov)! - Lower the minimum required VS Code version back to 1.100, so the extension installs on older editor builds again.

## 1.59.3

### Patch Changes

- [#3144](https://github.com/likec4/likec4/pull/3144) [`b381f20`](https://github.com/likec4/likec4/commit/b381f2010893f9ad1c735e4f634503106c0fd1f7) Thanks [@ckeller42](https://github.com/ckeller42)! - Fix Bootstrap icons in the VS Code preview so `iconColor` colors them correctly.

## 1.59.2

## 1.59.1

## 1.59.0

## 1.57.1

## 1.57.0

### Minor Changes

- [#2878](https://github.com/likec4/likec4/pull/2878) [`b7ff481`](https://github.com/likec4/likec4/commit/b7ff48171a0812978857af3f9edbffc6bdfeac9f) Thanks [@davydkov](https://github.com/davydkov)! - Experimental: AI-assisted semantic layout for diagrams

  Add AI layout advisor that analyzes diagram semantics and suggests graphviz layout hints (rank constraints, edge weights, invisible edges) for more readable and visually balanced diagrams. Includes a VSCode chat participant and command for triggering AI layout enhancement.

  This feature is experimental and may change in future releases.

- [#2935](https://github.com/likec4/likec4/pull/2935) [`35ba3f6`](https://github.com/likec4/likec4/commit/35ba3f637e45fc1072646f646b3442b3235cc29d) Thanks [@Kiiv](https://github.com/Kiiv)! - feat: add `includeAncestors` property to deployment views to include all ancestors of visible nodes. Fix https://github.com/likec4/likec4/issues/1483

## 1.56.0

### Patch Changes

- [`270926d`](https://github.com/likec4/likec4/commit/270926d25b6b8e94478e5dd356e79f0647461278) Thanks [@davydkov](https://github.com/davydkov)! - Fixed greedy output panel that stole focus from the editor on errors

## 1.55.1

### Patch Changes

- [#2896](https://github.com/likec4/likec4/pull/2896) [`d628461`](https://github.com/likec4/likec4/commit/d6284616ba5fefbd510fdbf6460238f9be94ab79) Thanks [@davydkov](https://github.com/davydkov)! - Fix programmatic config (`likec4.config.ts`) not being loaded in VSCode extension and standalone LSP

## 1.55.0

### Patch Changes

- [#2880](https://github.com/likec4/likec4/pull/2880) [`dd6de6e`](https://github.com/likec4/likec4/commit/dd6de6e8d3b302dd94c6f23b67d9026bca4f16ee) Thanks [@ckeller42](https://github.com/ckeller42)! - Fix external links in VSCode preview opening blank page instead of browser ([#2422](https://github.com/likec4/likec4/issues/2422))

- [#2877](https://github.com/likec4/likec4/pull/2877) [`51adb85`](https://github.com/likec4/likec4/commit/51adb85ad1097cdd4c95f9082533c8b33b124a42) Thanks [@davydkov](https://github.com/davydkov)! - Extract MCP server and tools to `@likec4/mcp` package. This will allow us to reuse MCP server and tools in other projects, and also will make the codebase cleaner and more modular.

- [#2861](https://github.com/likec4/likec4/pull/2861) [`9687f89`](https://github.com/likec4/likec4/commit/9687f8974309de08001db3699e8712c7beac2b07) Thanks [@davydkov](https://github.com/davydkov)! - Add `likec4.exclude` VS Code setting to exclude files and folders from LikeC4 processing via glob patterns

## 1.54.0

### Patch Changes

- [#2826](https://github.com/likec4/likec4/pull/2826) [`0a4af22`](https://github.com/likec4/likec4/commit/0a4af22540239b5ec95f32f039a1cc230fb84940) Thanks [@davydkov](https://github.com/davydkov)! - Improve navigation from preview panel to sources by showing editor in a different tab group (deterministically).

## 1.53.0

### Patch Changes

- [#2785](https://github.com/likec4/likec4/pull/2785) [`eddfe46`](https://github.com/likec4/likec4/commit/eddfe462b49d8dd598db443259bc2ba0820b76f1) Thanks [@davydkov](https://github.com/davydkov)! - Restore Markdown syntax highlighting in triple-quoted strings

- [#2773](https://github.com/likec4/likec4/pull/2773) [`f4698a6`](https://github.com/likec4/likec4/commit/f4698a61129c26eadd0b73acfcff3f81f85e99fe) Thanks [@davydkov](https://github.com/davydkov)! - Add configurable Node.js path for language server runtime

- [`2c8ed1c`](https://github.com/likec4/likec4/commit/2c8ed1c3cc0caa2ed45be14035156294afa68eb4) Thanks [@davydkov](https://github.com/davydkov)! - Fix web extension failing to start language server. Closes [#2702](https://github.com/likec4/likec4/issues/2702)

## 1.52.0

### Patch Changes

- [#2713](https://github.com/likec4/likec4/pull/2713) [`bc47423`](https://github.com/likec4/likec4/commit/bc474235cf31a7d42e8c4f25328a698bb7edefe3) Thanks [@davydkov](https://github.com/davydkov)! - Remove deprecated ManualLayoutV1 and related migration command

## 1.51.0

## 1.50.0

## 1.49.0

### Patch Changes

- [`d039d0b`](https://github.com/likec4/likec4/commit/d039d0b2dd0ce98e4ec96498877bb60e2c921829) Thanks [@davydkov](https://github.com/davydkov)! - Fixed "reload" screen in VSCode preview

- [#2624](https://github.com/likec4/likec4/pull/2624) [`507bab3`](https://github.com/likec4/likec4/commit/507bab30cf9e30450cedfc4b27f67718a387b2e7) Thanks [@davydkov](https://github.com/davydkov)! - LikeC4 Extension registers MCP server definition, enabling native MCP support in VSCode

## 1.48.0

### Minor Changes

- [`3049b78`](https://github.com/likec4/likec4/commit/3049b78701df485fff6fae2f0ac9ee08873872c2) Thanks [@davydkov](https://github.com/davydkov)! - Add Projects Overview to VSCode Extension. Improve navigation in preview panel.

## 1.47.0

### Patch Changes

- [`817d159`](https://github.com/likec4/likec4/commit/817d159df509b50963ef135c218936c35c460ab1) Thanks [@davydkov](https://github.com/davydkov)! - Completions for project name in `import` statements

## 1.46.4

### Patch Changes

- [#2509](https://github.com/likec4/likec4/pull/2509) [`9b93f25`](https://github.com/likec4/likec4/commit/9b93f25a568f4adba9bce414c0a776ed447c6676) - Fix generated PlantUML diagrams for unsupported names, [#2307](https://github.com/likec4/likec4/issues/2307)
- [#2506](https://github.com/likec4/likec4/pull/2506) [`39dcb77`](https://github.com/likec4/likec4/commit/39dcb77328310970f5d254e5a55f84a7a534524f) - Fixed "exclude" option in project configuration (it was working only with "\*\*/" prefix)
- [#2507](https://github.com/likec4/likec4/pull/2507) [`6e65818`](https://github.com/likec4/likec4/commit/6e658182dfb50a3366873f90831b1406178891b0) Bundle Bootstrap icons (2000+ icons, https://icons.getbootstrap.com/), closes [#2503](https://github.com/likec4/likec4/issues/2503)

## 1.46.3

### Patch Changes

- [#2495](https://github.com/likec4/likec4/pull/2495) [`d91e69c`](https://github.com/likec4/likec4/commit/d91e69c988b0e430215ada8b38d40f63821750db) Thanks [@davydkov](https://github.com/davydkov)! - Corrected resolution of project's included documents

- [#2493](https://github.com/likec4/likec4/pull/2493) [`5c5c33c`](https://github.com/likec4/likec4/commit/5c5c33ca615bb8b79592c688b9ab0e53bf9d55dc) Thanks [@renovate](https://github.com/apps/renovate)! - update chokidar to v5

- [#2495](https://github.com/likec4/likec4/pull/2495) [`aa7340c`](https://github.com/likec4/likec4/commit/aa7340c882a147cf7f659a1f93d10e1d137711d5) Thanks [@davydkov](https://github.com/davydkov)! - Remove workspace locks in ProjectsManager, as they lead to race conditions during extension activation. Fixes [#2466](https://github.com/likec4/likec4/issues/2466)

## 1.46.2
