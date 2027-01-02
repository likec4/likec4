# @likec4/vite-plugin

## 1.62.1

### Patch Changes

- [#3777](https://github.com/likec4/likec4/pull/3777) [`04fa809`](https://github.com/likec4/likec4/commit/04fa8098291ed2d1706da3855f02bfde5eeb223c) Thanks [@davydkov](https://github.com/davydkov)! - New experimental `--next` flag (`--try-next`) for `likec4 start` and `likec4 build` opens the next version of the UI, the docking shell: views open in tabs, with search, an inspector and docks. Several projects open on a workspace overview; a single project opens on its index view. "Share" copies a link that opens the tab as you see it: the view, the walkthrough step or the focus, the selection and the open panels. The same is set with `tryNext: true` in `likec4.app.config.ts` or in the options of the Vite plugin. Without the flag, the "Try new UI" button of `likec4 start` opens it from the current UI.
- Updated dependencies [[`8e15e75`](https://github.com/likec4/likec4/commit/8e15e753ffc58f0dcb769abae9c8b933fbea5f6b), [`3afe2ac`](https://github.com/likec4/likec4/commit/3afe2ace72be4003adc000f48c4053caeb83317b), [`d055d90`](https://github.com/likec4/likec4/commit/d055d9090e648a8c6b2df184623cb21703e40bcb), [`a42ac21`](https://github.com/likec4/likec4/commit/a42ac21e05c997da3d3661936f3a42d77b01d2cc), [`9329f7d`](https://github.com/likec4/likec4/commit/9329f7d2657442ad0e36fdc4433b55673c5fd582), [`782a016`](https://github.com/likec4/likec4/commit/782a0164b4253879b79959e1ca87cb65fe4e6d38), [`57979e9`](https://github.com/likec4/likec4/commit/57979e9ea95007cf1711e94e4e5e5349e196c005), [`47a3f8d`](https://github.com/likec4/likec4/commit/47a3f8dbc138c86bf3cdc50063ed581035e8a189), [`553240a`](https://github.com/likec4/likec4/commit/553240aa817287e0511012bfadaf54efd42d31eb), [`f127b6f`](https://github.com/likec4/likec4/commit/f127b6f3b47c3939ee9ad0f3e7995af742f36a29), [`e53ff56`](https://github.com/likec4/likec4/commit/e53ff563e5611406a783d9801cda0d0dd0402142), [`a718bc5`](https://github.com/likec4/likec4/commit/a718bc5d8360ee55822c7e03b6116d8546921030), [`e5b578a`](https://github.com/likec4/likec4/commit/e5b578a95b5623aaaf50de292a5544f458cd204b), [`f659ac2`](https://github.com/likec4/likec4/commit/f659ac22841eeb8170dcfdbfab9ef691ae829dd7), [`aa21bb2`](https://github.com/likec4/likec4/commit/aa21bb287456758d0de509c138ff7033768e8943), [`b664a1e`](https://github.com/likec4/likec4/commit/b664a1e30110c490999414ca9fd25058ef5b0bd1), [`34038aa`](https://github.com/likec4/likec4/commit/34038aa1f749772c6628beac4976552e7c43a57d), [`9bd0846`](https://github.com/likec4/likec4/commit/9bd0846d57444b11494e0d49406ba361df4d60d4)]:
  - @likec4/core@1.62.1
  - @likec4/language-services@1.62.1
  - @likec4/generators@1.62.1
  - @likec4/layouts@1.62.1
  - @likec4/config@1.62.1
  - @likec4/log@1.62.1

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

- [#3637](https://github.com/likec4/likec4/pull/3637) [`d337956`](https://github.com/likec4/likec4/commit/d337956973756b87ba07ee4bba09992cd98ccab1) Thanks [@davydkov](https://github.com/davydkov)! - Icons of the project are loaded together with its model, before the diagram is shown. Nodes no longer appear without icons first, and `likec4 export png` and `export jpg` no longer take screenshots before the icons are drawn.
  
  The `likec4:icons` virtual module exports `loadProjectIcons(projectId)`, which loads the icon renderer of the project and returns it, ready to render without `Suspense`.

- [#3616](https://github.com/likec4/likec4/pull/3616) [`5e68d29`](https://github.com/likec4/likec4/commit/5e68d29b1a47512687f1a3118aeb91390c5db8f6) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - The projects overview can hide projects, group them into nested frames, order the frames, color the frames and projects from metadata, and draw orthogonal edges. Set `projectsOverview` in `likec4.app.config.ts`. The `by` option of `groupBy`, `colorBy` and `exclude` takes a metadata key or a function of the project. The `colors` option of `groupBy` and `colorBy` takes a function of the value too. `order` takes a list or a comparator, and `routing` takes `spline` or `ortho`. A project without the grouping key stays in its parent frame, or on the canvas.
  
  The projects overview side panel can show or hide frames and edge bundles, show only one frame, search projects, highlight a project with its neighbors, and show edge counts between frames and per project. It also shows a color legend. The overview exports to the same formats as other views: PNG, JPG, DOT, D2, Mermaid, PlantUML and Draw.io. `webapp.exportFormats` controls the formats, and the overview offers a format only when every project enables it.
  
  A large projects overview now uses reduced graphics, so zooming does not drop frames.

- [#3631](https://github.com/likec4/likec4/pull/3631) [`78a0a62`](https://github.com/likec4/likec4/commit/78a0a623178acb920ecaed9e001aa24b8829be2f) Thanks [@davydkov](https://github.com/davydkov)! - In dev mode, `likec4:single-project` and `likec4:react` now update when projects are added, removed or renamed, instead of keeping the previous project until a full reload.
- Updated dependencies [[`8e14d01`](https://github.com/likec4/likec4/commit/8e14d01f06d4323b5a0339d4223a77981c3df41c), [`cfe136a`](https://github.com/likec4/likec4/commit/cfe136a86079bd89fec98a832d87f46e00097f43), [`0ae42a3`](https://github.com/likec4/likec4/commit/0ae42a39f3734a4ad575a8547d4d7ce52a4b865d), [`2352083`](https://github.com/likec4/likec4/commit/23520837ab9846a9d33677338dcb87990caffb97), [`3e9c2fc`](https://github.com/likec4/likec4/commit/3e9c2fc4b8ba0795b526576dc38e586336d1ba86), [`5a71bd3`](https://github.com/likec4/likec4/commit/5a71bd3d1480804e8390dfbba0867167d29ae7a2), [`238cd87`](https://github.com/likec4/likec4/commit/238cd877182905cc035921ce3fdb8a328093dd91), [`f7228e8`](https://github.com/likec4/likec4/commit/f7228e8f5114e2f995c4349bc5e38677042fb10a), [`8796956`](https://github.com/likec4/likec4/commit/8796956c1b62104b49312f7c2c3854bd5b28f9c5), [`35b0036`](https://github.com/likec4/likec4/commit/35b00369b19907a6851d311dc6a4ddf27232e026), [`392f39d`](https://github.com/likec4/likec4/commit/392f39d8908c6f4118c597347753edb9205aa408), [`8e4dc7d`](https://github.com/likec4/likec4/commit/8e4dc7d615944188b348d888ddcd62751d5dc874), [`0ed6ae7`](https://github.com/likec4/likec4/commit/0ed6ae7ee430dae0e884a6043db085ea8e0b2b40), [`7945a71`](https://github.com/likec4/likec4/commit/7945a713a5e7ee0c2bada3852b07c3f4ca21a9d5), [`ea47358`](https://github.com/likec4/likec4/commit/ea47358a5e4a0519db3266c87560c9d424b4abe0), [`d48102b`](https://github.com/likec4/likec4/commit/d48102bdd185ccd5a384d9eda5cc1be6940b1e03), [`e65ce76`](https://github.com/likec4/likec4/commit/e65ce76338a01077b24b855978bd6bc697a1efcf), [`b71e4fe`](https://github.com/likec4/likec4/commit/b71e4fed18f00e672cb85b5ec495ce7d99e59662)]:
  - @likec4/core@1.62.0
  - @likec4/layouts@1.62.0
  - @likec4/generators@1.62.0
  - @likec4/language-services@1.62.0
  - @likec4/config@1.62.0
  - @likec4/log@1.62.0

## 1.61.1

### Patch Changes

- [#3612](https://github.com/likec4/likec4/pull/3612) [`30d96fc`](https://github.com/likec4/likec4/commit/30d96fcb6c26950bb8213e5cd1ce5abe59cc928c) Thanks [@davydkov](https://github.com/davydkov)! - The projects overview page in a multi-project workspace is redesigned. Projects now open as cards by default, each showing the project's contact person, its folder in the workspace, and which projects it depends on or is used by; element, relationship and view counts appear when you hover a card. The page also has a table view, sorting and workspace totals; the previous diagram is still available as the Map view.
  
  A single-project workspace gets the same look: the project's views as cards with diagram previews or as a table, with the project totals, sorting by name, folder or type, and the same search.
  
  The projects page can now search inside every project: press `⌘K` or `/` to find elements and views across the whole workspace, grouped by project. Type `@name` to limit the search to one project; `kind:` and `#tag` work as in the diagram search.
  
  `Overlay` from `@likec4/diagram/custom` accepts `motionPreset="lift"`: a short fade with an 8px drop instead of the scale-in, for full-screen palettes.
  
  `likec4:projects` now includes each project's `contactPerson` from its config.
  
  In dev mode, clicking a project's folder on its card opens the project config in your editor, and "go to source" in a diagram opens the element, relationship or view at its exact position.
  
  Project cards flag views whose manual layout has drifted; hover the warning to see which views and jump to them.
- Updated dependencies [[`4e082a2`](https://github.com/likec4/likec4/commit/4e082a2eb642cb4a323c6e5de2d6ff5e92cb3db6), [`9cd23df`](https://github.com/likec4/likec4/commit/9cd23df2fb521b4a4ceb4742fbc9f247660bb550), [`a7ff6e6`](https://github.com/likec4/likec4/commit/a7ff6e6f706246783105b0ff31535b29469bb393), [`1e9df9c`](https://github.com/likec4/likec4/commit/1e9df9cb4e4b1c14b8401678fc1e5886562663fe), [`71b60d8`](https://github.com/likec4/likec4/commit/71b60d80eb3f38228be491c1b2da4dbb82553e43), [`e6f5c74`](https://github.com/likec4/likec4/commit/e6f5c740f11e3f9fb40c7ded148c92d09b82916f), [`bfb426f`](https://github.com/likec4/likec4/commit/bfb426fb63cfe876460c97692a4712f4033cf534), [`55955d7`](https://github.com/likec4/likec4/commit/55955d7e20cbf5a6f8a377e4b68e50f0cd771ba3), [`f3362da`](https://github.com/likec4/likec4/commit/f3362dac2ba35f36a89df05d22a786fd9aa90706), [`30d96fc`](https://github.com/likec4/likec4/commit/30d96fcb6c26950bb8213e5cd1ce5abe59cc928c), [`dbd2e22`](https://github.com/likec4/likec4/commit/dbd2e224870f810587ecc1eb050da350f53faffb)]:
  - @likec4/generators@1.61.1
  - @likec4/core@1.61.1
  - @likec4/language-services@1.61.1
  - @likec4/config@1.61.1
  - @likec4/layouts@1.61.1
  - @likec4/log@1.61.1

## 1.61.0

### Patch Changes

- [#3490](https://github.com/likec4/likec4/pull/3490) [`dcf8fef`](https://github.com/likec4/likec4/commit/dcf8fef824432db03c19ea5e30e218d7c2790e38) Thanks [@SwastikTripathi](https://github.com/SwastikTripathi)! - The files listed in `styles.customCss` are now read and their CSS is applied to diagrams. Before, the option was validated but had no effect.

- [#3522](https://github.com/likec4/likec4/pull/3522) [`2858b02`](https://github.com/likec4/likec4/commit/2858b0267416f367c26f237832bf2c62ae05c8d4) Thanks [@davydkov](https://github.com/davydkov)! - Experimental `customization` option in the LikeC4 Vite plugin: path to a file that default-exports `defineCustomComponents(...)` from `likec4/react`. Its UI overrides are applied to the LikeC4 application and to the components from `likec4:react`.
- Updated dependencies [[`615a6d1`](https://github.com/likec4/likec4/commit/615a6d194299331fe361ae52087e638b590389a7), [`dcf8fef`](https://github.com/likec4/likec4/commit/dcf8fef824432db03c19ea5e30e218d7c2790e38), [`334f3b2`](https://github.com/likec4/likec4/commit/334f3b224663336ac822fa0f631fd8455dc459b7), [`129495d`](https://github.com/likec4/likec4/commit/129495d8a8b24a3189c5fdf84886ab7d4eb37b09), [`aaa53f4`](https://github.com/likec4/likec4/commit/aaa53f42e7e3d20aa0cc85b7c63b4d2b1753738c), [`2f29031`](https://github.com/likec4/likec4/commit/2f29031acc36016d77502734923a0ef585051943), [`773bd9c`](https://github.com/likec4/likec4/commit/773bd9ce38ec781849cd2d941b59b5ea1468af76), [`3928222`](https://github.com/likec4/likec4/commit/3928222677937716bec5fe3f0999362cbba0dd27), [`c5eaa85`](https://github.com/likec4/likec4/commit/c5eaa85423a74f43f3e233e3c2db5aade1b9ed12), [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f), [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f), [`3a4bb8b`](https://github.com/likec4/likec4/commit/3a4bb8bd62ff1ce2af560d6280622cd5908395c6), [`b7ebce3`](https://github.com/likec4/likec4/commit/b7ebce3c1cdd0f9d92ff284a82e09e07b76f935d), [`5d6ba6b`](https://github.com/likec4/likec4/commit/5d6ba6bc428fdbf6a224cdb2b65187ca162d8a45), [`6756c79`](https://github.com/likec4/likec4/commit/6756c790d86400b5b5dd2db7a749fe0c3ce0ab26), [`9d25f39`](https://github.com/likec4/likec4/commit/9d25f392183b02c5bb962af3a30065a986352501), [`ca1ba7b`](https://github.com/likec4/likec4/commit/ca1ba7b20116671ac1d2c3a71408d5e504e21989), [`c313fb0`](https://github.com/likec4/likec4/commit/c313fb0ad5428e6cec5f752dcdf0d290a686b0dc), [`9e106b8`](https://github.com/likec4/likec4/commit/9e106b8d205b589d49e9c72d2a80dcdfb74a4aa1), [`c15d556`](https://github.com/likec4/likec4/commit/c15d5560eeb5ac41f95bf2ccf96b0665437d6c69), [`d1f5178`](https://github.com/likec4/likec4/commit/d1f51781912a64284403e707f734379699acc385), [`0da542e`](https://github.com/likec4/likec4/commit/0da542e11708825061395fa25b91a1236ed9241e)]:
  - @likec4/config@1.61.0
  - @likec4/core@1.61.0
  - @likec4/generators@1.61.0
  - @likec4/language-services@1.61.0
  - @likec4/icons@1.46.5
  - @likec4/layouts@1.61.0
  - @likec4/log@1.61.0

## 1.60.0

### Patch Changes

- Updated dependencies [[`1fb8e00`](https://github.com/likec4/likec4/commit/1fb8e00a8324bcd4a691025b6228e445150dcc6a), [`3e1abd7`](https://github.com/likec4/likec4/commit/3e1abd7365dfc2d2fa749415fbef64580ef71c75), [`1c22fb0`](https://github.com/likec4/likec4/commit/1c22fb0bc42d9a0c7a9411efba39546aeeb55437), [`a25fcfa`](https://github.com/likec4/likec4/commit/a25fcfae8e47f3c5c3189b3e534a9c9be4a6aead), [`feb3f4e`](https://github.com/likec4/likec4/commit/feb3f4e4cacb9f456161145f97aeed7143160599), [`1332900`](https://github.com/likec4/likec4/commit/1332900ecc79a10aaa81c5aef2334c6a018974dc), [`2bf291e`](https://github.com/likec4/likec4/commit/2bf291e6deec01c679e62c881a394eb9a53c51cd), [`57c70ef`](https://github.com/likec4/likec4/commit/57c70ef0952cae0c31d53ef6f266495e92a7661c), [`3e1abd7`](https://github.com/likec4/likec4/commit/3e1abd7365dfc2d2fa749415fbef64580ef71c75)]:
  - @likec4/generators@1.60.0
  - @likec4/core@1.60.0
  - @likec4/layouts@1.60.0
  - @likec4/config@1.60.0
  - @likec4/language-services@1.60.0
  - @likec4/log@1.60.0

## 1.59.4

### Patch Changes

- Updated dependencies [[`4e6ee7a`](https://github.com/likec4/likec4/commit/4e6ee7afc526f3dcacd2b5fb03c9d669c3b78cad), [`add966b`](https://github.com/likec4/likec4/commit/add966b37a0df38e57b84181c3d67f973c099dd2), [`57c097c`](https://github.com/likec4/likec4/commit/57c097c53acdc28347922763aa39e96c3d4d8a5d), [`f0f3ec6`](https://github.com/likec4/likec4/commit/f0f3ec65212ff0bd0e7d2849d11bebeeeb070c90), [`4b59d64`](https://github.com/likec4/likec4/commit/4b59d6464a2ff347ffc6380037f5c5899a38b5de)]:
  - @likec4/core@1.59.4
  - @likec4/generators@1.59.4
  - @likec4/config@1.59.4
  - @likec4/language-services@1.59.4
  - @likec4/layouts@1.59.4
  - @likec4/log@1.59.4
  - @likec4/icons@1.46.4

## 1.59.3

### Patch Changes

- [#3161](https://github.com/likec4/likec4/pull/3161) [`ee4925d`](https://github.com/likec4/likec4/commit/ee4925dcf8d8a8d953be0e23cc26a04760116164) Thanks [@JJordan0C](https://github.com/JJordan0C)! - Define project-scoped LikeC4 web components directly from the Vite plugin with `likec4:webcomponents/<project-id>`.

- [#3155](https://github.com/likec4/likec4/pull/3155) [`ecae4b2`](https://github.com/likec4/likec4/commit/ecae4b28259040be97f17041ebcf6ce535fc5fe4) Thanks [@ckeller42](https://github.com/ckeller42)! - Render custom SVG icons reliably in relationship views and allow local SVG icons that use `currentColor` to follow `iconColor`.
- Updated dependencies [[`0888635`](https://github.com/likec4/likec4/commit/0888635f3269978599d0fd724529f876332b362c), [`39dc9cf`](https://github.com/likec4/likec4/commit/39dc9cfc729d2e92d9dd0bb4553ed5abca0a3e5d), [`dc7eba2`](https://github.com/likec4/likec4/commit/dc7eba24559706f2e41ee5f8bfd66e79363de435), [`bdefe0b`](https://github.com/likec4/likec4/commit/bdefe0b4983a86518bf4a5359bd5ba1511c8473a), [`d1099dd`](https://github.com/likec4/likec4/commit/d1099dd4cd14ab0aec891eb66622f0c070530345), [`260ac73`](https://github.com/likec4/likec4/commit/260ac730bdfdeb5a27d4a23497b14ad3e2670de6), [`8a4a690`](https://github.com/likec4/likec4/commit/8a4a6905d5cfd63c1c2e443ea93ad86aba474d5e), [`5b09f1d`](https://github.com/likec4/likec4/commit/5b09f1d2880664635f40b2fb21781332144e75c9), [`61677a8`](https://github.com/likec4/likec4/commit/61677a8e5861f36c12e4f379f1623d9af455fa30)]:
  - @likec4/core@1.59.3
  - @likec4/generators@1.59.3
  - @likec4/language-services@1.59.3
  - @likec4/config@1.59.3
  - @likec4/layouts@1.59.3
  - @likec4/log@1.59.3
  - @likec4/icons@1.46.4

## 1.59.2

### Patch Changes

- Updated dependencies []:
  - @likec4/language-services@1.59.2
  - @likec4/config@1.59.2
  - @likec4/core@1.59.2
  - @likec4/generators@1.59.2
  - @likec4/layouts@1.59.2
  - @likec4/log@1.59.2
  - @likec4/icons@1.46.4

## 1.59.1

### Patch Changes

- Updated dependencies []:
  - @likec4/language-services@1.59.1
  - @likec4/config@1.59.1
  - @likec4/core@1.59.1
  - @likec4/generators@1.59.1
  - @likec4/layouts@1.59.1
  - @likec4/log@1.59.1
  - @likec4/icons@1.46.4

## 1.59.0

### Patch Changes

- Updated dependencies [[`76ef007`](https://github.com/likec4/likec4/commit/76ef007fd2fb0c6d52cedcdb3ef048a9f2a624c4), [`0994577`](https://github.com/likec4/likec4/commit/09945775fb0c4c64b79eae6f17ee0abce92ef8f1), [`9b9727f`](https://github.com/likec4/likec4/commit/9b9727fcd1201296c4d7e09f7446edd38669328a), [`d0a05fe`](https://github.com/likec4/likec4/commit/d0a05fe8e29105444762542c78c9861a13bfaff0), [`1814846`](https://github.com/likec4/likec4/commit/1814846f629971cec2a392222ab00c42abea47ed), [`061e687`](https://github.com/likec4/likec4/commit/061e6872ee80b1381d3ec047663a22d1ebe6bab5)]:
  - @likec4/core@1.59.0
  - @likec4/layouts@1.59.0
  - @likec4/generators@1.59.0
  - @likec4/language-services@1.59.0
  - @likec4/config@1.59.0
  - @likec4/log@1.59.0
  - @likec4/icons@1.46.4

## 1.57.1

### Patch Changes

- Updated dependencies [[`f2c0b57`](https://github.com/likec4/likec4/commit/f2c0b57485e912e85a986d5f89408a6039538ecc), [`8ad28c7`](https://github.com/likec4/likec4/commit/8ad28c777c76f294483c352180c7e3ea037eddfd), [`75e1510`](https://github.com/likec4/likec4/commit/75e1510def804bf9931bf222b03d1034e1181d04)]:
  - @likec4/core@1.57.1
  - @likec4/config@1.57.1
  - @likec4/generators@1.57.1
  - @likec4/language-services@1.57.1
  - @likec4/layouts@1.57.1
  - @likec4/log@1.57.1
  - @likec4/icons@1.46.4

## 1.57.0

### Patch Changes

- Updated dependencies [[`b7ff481`](https://github.com/likec4/likec4/commit/b7ff48171a0812978857af3f9edbffc6bdfeac9f), [`783155b`](https://github.com/likec4/likec4/commit/783155bba49ec60485af2c7f420fbb28e893955c), [`311b93d`](https://github.com/likec4/likec4/commit/311b93de360556b9583b901c5ad3d6692b9c9f03), [`35ba3f6`](https://github.com/likec4/likec4/commit/35ba3f637e45fc1072646f646b3442b3235cc29d)]:
  - @likec4/layouts@1.57.0
  - @likec4/generators@1.57.0
  - @likec4/core@1.57.0
  - @likec4/language-services@1.57.0
  - @likec4/config@1.57.0
  - @likec4/log@1.57.0
  - @likec4/icons@1.46.4

## 1.56.0

### Patch Changes

- [`ab726ed`](https://github.com/likec4/likec4/commit/ab726eda9ec87b75fd72e056fb5f89ef78fe71e0) Thanks [@davydkov](https://github.com/davydkov)! - Extract web app into a separate `@likec4/spa` package, decoupling it from the CLI for better modularity, faster builds and smaller bundles — resolves [#2689](https://github.com/likec4/likec4/issues/2689)

  The new package also improves DX by eliminating the dependency "magic" that existed in the CLI package

- [#2906](https://github.com/likec4/likec4/pull/2906) [`af34764`](https://github.com/likec4/likec4/commit/af3476421fd8938a897240ad6fd1c70068d1e070) Thanks [@davydkov](https://github.com/davydkov)! - Load icons on demand from CDN instead of bundling all icon components, reducing bundle size. Icons are resolved from local cache, then `@likec4/icons` package, then fetched from `icons.like-c4.dev`.

- Updated dependencies [[`935f6bb`](https://github.com/likec4/likec4/commit/935f6bb3fc42b88669bd8af65947a201f8e3d490), [`af34764`](https://github.com/likec4/likec4/commit/af3476421fd8938a897240ad6fd1c70068d1e070), [`ace5b2e`](https://github.com/likec4/likec4/commit/ace5b2e5cd261f47bd2e93b6f495e2122ceef16d), [`5f46082`](https://github.com/likec4/likec4/commit/5f460821526d851ef3bbf8be5a2bd749c2df6a8a)]:
  - @likec4/language-server@1.56.0
  - @likec4/log@1.56.0
  - @likec4/core@1.56.0
  - @likec4/language-services@1.56.0
  - @likec4/config@1.56.0
  - @likec4/generators@1.56.0
  - @likec4/layouts@1.56.0

## 1.55.1

### Patch Changes

- Updated dependencies [[`41ee8b7`](https://github.com/likec4/likec4/commit/41ee8b715fabecf8022a3440c971adeea1e8f9a3)]:
  - @likec4/language-server@1.55.1
  - @likec4/language-services@1.55.1
  - @likec4/core@1.55.1
  - @likec4/config@1.55.1
  - @likec4/generators@1.55.1
  - @likec4/layouts@1.55.1
  - @likec4/log@1.55.1

## 1.55.0

### Patch Changes

- [#2876](https://github.com/likec4/likec4/pull/2876) [`9ea1bf1`](https://github.com/likec4/likec4/commit/9ea1bf1e4146c4145c3e6d5bd508863906d4bded) Thanks [@ckeller42](https://github.com/ckeller42)! - Fix codegen react and view hooks not applying manual layouts (views now use `$layouted` via LikeC4ViewModel)

- Updated dependencies [[`6b87578`](https://github.com/likec4/likec4/commit/6b87578486c821fdc1060d69867a10f3c7e6ca9b), [`f684e2f`](https://github.com/likec4/likec4/commit/f684e2fb59745fe62ac2b43c68f1e453ab884cc8), [`347b48f`](https://github.com/likec4/likec4/commit/347b48f7bb67e0a480e231d57c4feeca09b32383), [`9834ebb`](https://github.com/likec4/likec4/commit/9834ebbfa32bdcb40710aac9038839e9da70031e), [`c0048b6`](https://github.com/likec4/likec4/commit/c0048b6ca156508c893e072dfbf9d75bbe4dd8ad), [`51adb85`](https://github.com/likec4/likec4/commit/51adb85ad1097cdd4c95f9082533c8b33b124a42), [`9687f89`](https://github.com/likec4/likec4/commit/9687f8974309de08001db3699e8712c7beac2b07)]:
  - @likec4/core@1.55.0
  - @likec4/language-server@1.55.0
  - @likec4/language-services@1.55.0
  - @likec4/config@1.55.0
  - @likec4/generators@1.55.0
  - @likec4/layouts@1.55.0
  - @likec4/log@1.55.0

## 1.54.0

### Patch Changes

- Updated dependencies [[`302f020`](https://github.com/likec4/likec4/commit/302f020e4e892d94159255a876da0119f9c8d9c9), [`b6f6a35`](https://github.com/likec4/likec4/commit/b6f6a35aff00e141c8f0a04686579b08773c2d7b), [`06ca18f`](https://github.com/likec4/likec4/commit/06ca18f9f0d69602917ff90b65e165bd8edffb25), [`15e92a4`](https://github.com/likec4/likec4/commit/15e92a4a62c67a7c4e0130011fadb67decd13c31)]:
  - @likec4/language-server@1.54.0
  - @likec4/generators@1.54.0
  - @likec4/language-services@1.54.0
  - @likec4/config@1.54.0
  - @likec4/core@1.54.0
  - @likec4/layouts@1.54.0
  - @likec4/log@1.54.0

## 1.53.0

### Patch Changes

- [#2733](https://github.com/likec4/likec4/pull/2733) [`22cde07`](https://github.com/likec4/likec4/commit/22cde07331a7d375d30c1220a1603576e8438735) Thanks [@purple52](https://github.com/purple52)! - Add `landingPage` configuration option to control the landing page behavior:

  - `redirect: true` to skip the landing page and go directly to the index view
  - `include` / `exclude` selectors to filter which views appear in the landing page grid

- Updated dependencies [[`d4aa31a`](https://github.com/likec4/likec4/commit/d4aa31ac1c1f14381a35f59d00880e75c7a4332e), [`eddfe46`](https://github.com/likec4/likec4/commit/eddfe462b49d8dd598db443259bc2ba0820b76f1), [`9a3fa0b`](https://github.com/likec4/likec4/commit/9a3fa0bfd78dfbbd0fa9b26f2f872445c5b9ddcf), [`22cde07`](https://github.com/likec4/likec4/commit/22cde07331a7d375d30c1220a1603576e8438735), [`bb95d5a`](https://github.com/likec4/likec4/commit/bb95d5a601f630b0d8deb73ac4e83191b00a33c1), [`cf5acbc`](https://github.com/likec4/likec4/commit/cf5acbcb8410cd66342e39a490fcfd9d91619916), [`39df42e`](https://github.com/likec4/likec4/commit/39df42e69d11a74cfbda94258321860d9437a3f7)]:
  - @likec4/generators@1.53.0
  - @likec4/language-services@1.53.0
  - @likec4/config@1.53.0
  - @likec4/core@1.53.0
  - @likec4/language-server@1.53.0
  - @likec4/layouts@1.53.0
  - @likec4/log@1.53.0

## 1.52.0

### Patch Changes

- Updated dependencies [[`2c6a43d`](https://github.com/likec4/likec4/commit/2c6a43da4552dbd40473effba65c7b04e165a7f3), [`4d579d6`](https://github.com/likec4/likec4/commit/4d579d6990bd3f59fb8420d2adb0e246fd9dfdcc), [`a80d2e8`](https://github.com/likec4/likec4/commit/a80d2e85c8c508236262156d4ef45e28750c295c), [`aab9343`](https://github.com/likec4/likec4/commit/aab9343f0e149d978915a13429ff367dc284937b), [`bc47423`](https://github.com/likec4/likec4/commit/bc474235cf31a7d42e8c4f25328a698bb7edefe3)]:
  - @likec4/language-server@1.52.0
  - @likec4/language-services@1.52.0
  - @likec4/config@1.52.0
  - @likec4/generators@1.52.0
  - @likec4/core@1.52.0
  - @likec4/layouts@1.52.0
  - @likec4/log@1.52.0

## 1.51.0

### Patch Changes

- Updated dependencies [[`70e0f7d`](https://github.com/likec4/likec4/commit/70e0f7db20c0945d37a6b2f77ad9722abf4706ce), [`026ef4a`](https://github.com/likec4/likec4/commit/026ef4ab673f07669f460d4b075918f5045ecddd)]:
  - @likec4/language-server@1.51.0
  - @likec4/language-services@1.51.0
  - @likec4/core@1.51.0
  - @likec4/config@1.51.0
  - @likec4/generators@1.51.0
  - @likec4/layouts@1.51.0
  - @likec4/log@1.51.0

## 1.50.0

### Patch Changes

- [#2639](https://github.com/likec4/likec4/pull/2639) [`871f134`](https://github.com/likec4/likec4/commit/871f134911d3a1313c62fb002f2834e94dc305d0) Thanks [@davydkov](https://github.com/davydkov)! - Enable "Export to Draw.io" in the app's export menu — opens app.diagrams.net with the current diagram pre-loaded

- Updated dependencies [[`fe468d8`](https://github.com/likec4/likec4/commit/fe468d830544e6f0051ea2203ab137d46932d11e), [`871f134`](https://github.com/likec4/likec4/commit/871f134911d3a1313c62fb002f2834e94dc305d0), [`68ab5f6`](https://github.com/likec4/likec4/commit/68ab5f6652b43f2f6e52fd3cd2736cdc3672e3cf), [`68ab5f6`](https://github.com/likec4/likec4/commit/68ab5f6652b43f2f6e52fd3cd2736cdc3672e3cf), [`5ce02f8`](https://github.com/likec4/likec4/commit/5ce02f8e1fa437c3f7597a546ae3b08515712ac1), [`0587b66`](https://github.com/likec4/likec4/commit/0587b6609ec9eb372aa3ff8eae2fd3a82c789144)]:
  - @likec4/core@1.50.0
  - @likec4/config@1.50.0
  - @likec4/language-server@1.50.0
  - @likec4/generators@1.50.0
  - @likec4/language-services@1.50.0
  - @likec4/layouts@1.50.0
  - @likec4/log@1.50.0

## 1.49.0

### Patch Changes

- Updated dependencies [[`3f28e65`](https://github.com/likec4/likec4/commit/3f28e65162d895a5afd3b61e3dcf1c0c9d67c661), [`f42c046`](https://github.com/likec4/likec4/commit/f42c046cd4bf1a3f4037cb2020268e729f018300), [`507bab3`](https://github.com/likec4/likec4/commit/507bab30cf9e30450cedfc4b27f67718a387b2e7), [`39447c5`](https://github.com/likec4/likec4/commit/39447c5f59ce2466cc7a01f7bc5aaef4cb6fcb45), [`12d472b`](https://github.com/likec4/likec4/commit/12d472b19f75a400fb4452cfb9d1be9392792118), [`e10ea04`](https://github.com/likec4/likec4/commit/e10ea04bd2119b83cbd4c625640e63cd6e3f2e96), [`731a6cb`](https://github.com/likec4/likec4/commit/731a6cb278ef6bc06280bf1ba3b2d8f79c7d7fe6), [`1c6e427`](https://github.com/likec4/likec4/commit/1c6e4273d96774b5c5c7ee52047539e15bb265e2)]:
  - @likec4/config@1.49.0
  - @likec4/core@1.49.0
  - @likec4/language-server@1.49.0
  - @likec4/language-services@1.49.0
  - @likec4/generators@1.49.0
  - @likec4/layouts@1.49.0
  - @likec4/log@1.49.0
