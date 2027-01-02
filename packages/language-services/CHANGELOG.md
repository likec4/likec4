# @likec4/language-services

## 1.62.1

### Patch Changes

- [`3afe2ac`](https://github.com/likec4/likec4/commit/3afe2ace72be4003adc000f48c4053caeb83317b) Thanks [@davydkov](https://github.com/davydkov)! - Added the `--cache-dir` option to `likec4 start`, `build`, `validate`, `export png`, `export jpg` and `mcp`, and to `likec4-mcp`. It keeps computed layouts on disk, so projects with thousands of views do not lay out all of them again.

- [`57979e9`](https://github.com/likec4/likec4/commit/57979e9ea95007cf1711e94e4e5e5349e196c005) Thanks [@davydkov](https://github.com/davydkov)! - Large workspaces, especially with many projects, open faster and update faster after an edit.
  
  Fixed views that stayed outdated after a change in a document shared between projects: now every project that includes the document is updated, not only the one that owns it.

- [#3697](https://github.com/likec4/likec4/pull/3697) [`a718bc5`](https://github.com/likec4/likec4/commit/a718bc5d8360ee55822c7e03b6116d8546921030) Thanks [@flaviomartil](https://github.com/flaviomartil)! - Tags no longer have to be declared in the specification upfront. Using a tag that is not declared yet, for example `#deprecated` on an element, declares it inline and adds it to the specification. Declare tags in the specification when you need to assign them a color; a specification declaration takes precedence over inline uses.

- [`f659ac2`](https://github.com/likec4/likec4/commit/f659ac22841eeb8170dcfdbfab9ef691ae829dd7) Thanks [@davydkov](https://github.com/davydkov)! - Memory use no longer grows without limit during long editing sessions, and is lower in workspaces with many projects.

- [`34038aa`](https://github.com/likec4/likec4/commit/34038aa1f749772c6628beac4976552e7c43a57d) Thanks [@davydkov](https://github.com/davydkov)! - Removed `LikeC4.syncDocumentsFromDisk()`. To pick up changes on disk, open the workspace with `watch: true` and subscribe with `onModelUpdate()`.

- [`9bd0846`](https://github.com/likec4/likec4/commit/9bd0846d57444b11494e0d49406ba361df4d60d4) Thanks [@davydkov](https://github.com/davydkov)! - The VSCode extension keeps computed layouts on disk: they are available after a restart, and the editor, the MCP server and PNG export do not compute the same layouts again.
- Updated dependencies [[`8e15e75`](https://github.com/likec4/likec4/commit/8e15e753ffc58f0dcb769abae9c8b933fbea5f6b), [`3afe2ac`](https://github.com/likec4/likec4/commit/3afe2ace72be4003adc000f48c4053caeb83317b), [`d055d90`](https://github.com/likec4/likec4/commit/d055d9090e648a8c6b2df184623cb21703e40bcb), [`3a07034`](https://github.com/likec4/likec4/commit/3a07034c3d6c0d536865b8d28b4d6f67548b9838), [`140b8b6`](https://github.com/likec4/likec4/commit/140b8b689466016f7159e6219c511fdcf734db5b), [`e4d3e87`](https://github.com/likec4/likec4/commit/e4d3e877b8633945d34de8eb8eb19b5de4d68d5b), [`a42ac21`](https://github.com/likec4/likec4/commit/a42ac21e05c997da3d3661936f3a42d77b01d2cc), [`39d6023`](https://github.com/likec4/likec4/commit/39d6023676c45ad1ca45be2eaf0b3b3d292da8c7), [`9329f7d`](https://github.com/likec4/likec4/commit/9329f7d2657442ad0e36fdc4433b55673c5fd582), [`782a016`](https://github.com/likec4/likec4/commit/782a0164b4253879b79959e1ca87cb65fe4e6d38), [`57979e9`](https://github.com/likec4/likec4/commit/57979e9ea95007cf1711e94e4e5e5349e196c005), [`084c08e`](https://github.com/likec4/likec4/commit/084c08e19ab6256fad46a4d13890b86b56ddddf9), [`47a3f8d`](https://github.com/likec4/likec4/commit/47a3f8dbc138c86bf3cdc50063ed581035e8a189), [`553240a`](https://github.com/likec4/likec4/commit/553240aa817287e0511012bfadaf54efd42d31eb), [`f127b6f`](https://github.com/likec4/likec4/commit/f127b6f3b47c3939ee9ad0f3e7995af742f36a29), [`e53ff56`](https://github.com/likec4/likec4/commit/e53ff563e5611406a783d9801cda0d0dd0402142), [`a718bc5`](https://github.com/likec4/likec4/commit/a718bc5d8360ee55822c7e03b6116d8546921030), [`e5b578a`](https://github.com/likec4/likec4/commit/e5b578a95b5623aaaf50de292a5544f458cd204b), [`f659ac2`](https://github.com/likec4/likec4/commit/f659ac22841eeb8170dcfdbfab9ef691ae829dd7), [`01fbaa7`](https://github.com/likec4/likec4/commit/01fbaa74ade2514ed60ca236435f193994e4c03a), [`aa21bb2`](https://github.com/likec4/likec4/commit/aa21bb287456758d0de509c138ff7033768e8943), [`58e889b`](https://github.com/likec4/likec4/commit/58e889b870000de94665f60cc35c3412a456b557), [`b664a1e`](https://github.com/likec4/likec4/commit/b664a1e30110c490999414ca9fd25058ef5b0bd1), [`9bd0846`](https://github.com/likec4/likec4/commit/9bd0846d57444b11494e0d49406ba361df4d60d4), [`7f82d0a`](https://github.com/likec4/likec4/commit/7f82d0a3d56a9576bccae0dc4645cc9c4a3e22ea)]:
  - @likec4/core@1.62.1
  - @likec4/language-server@1.62.1
  - @likec4/generators@1.62.1
  - @likec4/layouts@1.62.1
  - @likec4/config@1.62.1
  - @likec4/log@1.62.1

## 1.62.0

### Patch Changes

- [#3637](https://github.com/likec4/likec4/pull/3637) [`392f39d`](https://github.com/likec4/likec4/commit/392f39d8908c6f4118c597347753edb9205aa408) Thanks [@davydkov](https://github.com/davydkov)! - The dev server (`likec4 start --project`, the Vite plugin with `includeProjects` or a `LikeC4` instance) ignores validation errors in projects it does not serve: such errors no longer block hot reload of the included projects and are not shown in the error overlay. With `includeProjects`, `printErrors` and `throwIfInvalid` of `fromWorkspace` also check only the included projects.
  
  `getErrors`, `getWarnings`, `hasErrors` and `printErrors` of `LikeC4` accept `{ scope: 'included' }` to check only documents of the included projects.

- [#3637](https://github.com/likec4/likec4/pull/3637) [`8e4dc7d`](https://github.com/likec4/likec4/commit/8e4dc7d615944188b348d888ddcd62751d5dc874) Thanks [@davydkov](https://github.com/davydkov)! - `LikeC4.fromWorkspace` and the Vite plugin accept `includeProjects` (a project id or a list of ids) to limit the instance to these projects. The whole workspace is still parsed, so imports from other projects keep working. With a single project, it is used when no project is given, and sources outside of every project belong to it.
  
  The Vite plugin accepts a ready `LikeC4` instance with the new `likec4` option, which respects included projects. The `languageServices` option is deprecated.
  
  CLI commands with `--project` now load the workspace limited to that project, and accept the path to the project folder in every command. Sources outside of every project are now part of the selected project.
  
  `ProjectsManager.defaultProjectId` can no longer be set; pass `workspaceSettings.includeProjects` when creating the language services instead.

- [#3643](https://github.com/likec4/likec4/pull/3643) [`d48102b`](https://github.com/likec4/likec4/commit/d48102bdd185ccd5a384d9eda5cc1be6940b1e03) Thanks [@davydkov](https://github.com/davydkov)! - **Save as PNG** and **Copy as PNG** keep the LikeC4 CLI and browser open between exports, so the next diagram does not pay for startup again. `likec4.export.sessionTimeout` sets how many minutes to keep them (default 10). `0` closes the process after every export.
  
  The session client also resolves whether the LikeC4 CLI is installed in a project. The VS Code extension and the CLI share it, and it starts the project's own binary when one is installed.
  
  `likec4 export png --session` serves those repeated captures: one Vite server, one browser, and a JSON request per view on stdin. Each request chooses PNG or JPEG, so one session can serve both. The process exits when stdin closes or `--idle-timeout` elapses.
  
  `LikeC4.syncDocumentsFromDisk()` re-reads workspace sources from disk and returns a revision that changes when a document changes, so a long-lived process can capture what was just saved.
- Updated dependencies [[`8e14d01`](https://github.com/likec4/likec4/commit/8e14d01f06d4323b5a0339d4223a77981c3df41c), [`cfe136a`](https://github.com/likec4/likec4/commit/cfe136a86079bd89fec98a832d87f46e00097f43), [`0ae42a3`](https://github.com/likec4/likec4/commit/0ae42a39f3734a4ad575a8547d4d7ce52a4b865d), [`2352083`](https://github.com/likec4/likec4/commit/23520837ab9846a9d33677338dcb87990caffb97), [`3e9c2fc`](https://github.com/likec4/likec4/commit/3e9c2fc4b8ba0795b526576dc38e586336d1ba86), [`5a71bd3`](https://github.com/likec4/likec4/commit/5a71bd3d1480804e8390dfbba0867167d29ae7a2), [`05efafe`](https://github.com/likec4/likec4/commit/05efafe05ff677f67186047814dcc531ca61a31a), [`afa9ee1`](https://github.com/likec4/likec4/commit/afa9ee1009297baddbf0ed37611b03c698b3c091), [`386401e`](https://github.com/likec4/likec4/commit/386401ed0f550a2c10140ddf5e85555c5ba430b3), [`238cd87`](https://github.com/likec4/likec4/commit/238cd877182905cc035921ce3fdb8a328093dd91), [`f7228e8`](https://github.com/likec4/likec4/commit/f7228e8f5114e2f995c4349bc5e38677042fb10a), [`30c84de`](https://github.com/likec4/likec4/commit/30c84de117b5516dd6855bd39d51d51e109d4681), [`b04575a`](https://github.com/likec4/likec4/commit/b04575add41fa28f54d821718e3261552902481a), [`8796956`](https://github.com/likec4/likec4/commit/8796956c1b62104b49312f7c2c3854bd5b28f9c5), [`35b0036`](https://github.com/likec4/likec4/commit/35b00369b19907a6851d311dc6a4ddf27232e026), [`90d8082`](https://github.com/likec4/likec4/commit/90d8082736935b7a35e86a0a1bfc2cb32571cf56), [`8130e0e`](https://github.com/likec4/likec4/commit/8130e0e670e03c0e57f00572d323c24c4369f66e), [`526d3f7`](https://github.com/likec4/likec4/commit/526d3f7040c30d50d6659119a4feb54905122600), [`ee06da4`](https://github.com/likec4/likec4/commit/ee06da4b95720cbf4bbe7c2b3a998a4debb25d73), [`8e4dc7d`](https://github.com/likec4/likec4/commit/8e4dc7d615944188b348d888ddcd62751d5dc874), [`0ed6ae7`](https://github.com/likec4/likec4/commit/0ed6ae7ee430dae0e884a6043db085ea8e0b2b40), [`7945a71`](https://github.com/likec4/likec4/commit/7945a713a5e7ee0c2bada3852b07c3f4ca21a9d5), [`ea47358`](https://github.com/likec4/likec4/commit/ea47358a5e4a0519db3266c87560c9d424b4abe0), [`e65ce76`](https://github.com/likec4/likec4/commit/e65ce76338a01077b24b855978bd6bc697a1efcf), [`b71e4fe`](https://github.com/likec4/likec4/commit/b71e4fed18f00e672cb85b5ec495ce7d99e59662)]:
  - @likec4/core@1.62.0
  - @likec4/language-server@1.62.0
  - @likec4/layouts@1.62.0
  - @likec4/generators@1.62.0
  - @likec4/config@1.62.0
  - @likec4/log@1.62.0

## 1.61.1

### Patch Changes

- Updated dependencies [[`4e082a2`](https://github.com/likec4/likec4/commit/4e082a2eb642cb4a323c6e5de2d6ff5e92cb3db6), [`9cd23df`](https://github.com/likec4/likec4/commit/9cd23df2fb521b4a4ceb4742fbc9f247660bb550), [`a7ff6e6`](https://github.com/likec4/likec4/commit/a7ff6e6f706246783105b0ff31535b29469bb393), [`1e9df9c`](https://github.com/likec4/likec4/commit/1e9df9cb4e4b1c14b8401678fc1e5886562663fe), [`27b3257`](https://github.com/likec4/likec4/commit/27b3257302ce40318b241b298e92825623e34391), [`0c3b152`](https://github.com/likec4/likec4/commit/0c3b152276de46705d6f47bf53e281d32a29e7c8), [`71b60d8`](https://github.com/likec4/likec4/commit/71b60d80eb3f38228be491c1b2da4dbb82553e43), [`2cd6b32`](https://github.com/likec4/likec4/commit/2cd6b32b02480093fd760ebaab94b566afbe0081), [`1f8f1e7`](https://github.com/likec4/likec4/commit/1f8f1e7c2b777126ba3b649814d568e1cd5b219d), [`e6f5c74`](https://github.com/likec4/likec4/commit/e6f5c740f11e3f9fb40c7ded148c92d09b82916f), [`bfb426f`](https://github.com/likec4/likec4/commit/bfb426fb63cfe876460c97692a4712f4033cf534), [`55955d7`](https://github.com/likec4/likec4/commit/55955d7e20cbf5a6f8a377e4b68e50f0cd771ba3), [`f3362da`](https://github.com/likec4/likec4/commit/f3362dac2ba35f36a89df05d22a786fd9aa90706), [`30d96fc`](https://github.com/likec4/likec4/commit/30d96fcb6c26950bb8213e5cd1ce5abe59cc928c), [`dbd2e22`](https://github.com/likec4/likec4/commit/dbd2e224870f810587ecc1eb050da350f53faffb)]:
  - @likec4/generators@1.61.1
  - @likec4/core@1.61.1
  - @likec4/language-server@1.61.1
  - @likec4/config@1.61.1
  - @likec4/layouts@1.61.1
  - @likec4/log@1.61.1

## 1.61.0

### Patch Changes

- [#3495](https://github.com/likec4/likec4/pull/3495) [`2f29031`](https://github.com/likec4/likec4/commit/2f29031acc36016d77502734923a0ef585051943) Thanks [@davydkov](https://github.com/davydkov)! - `diagrams()` is deprecated, use `layoutedModel()` instead. Manual layouts are applied by the views of the layouted model: `model.view(id).$layouted` returns the view with manual layout applied, `$view` returns the latest auto layout.
  
  The `likec4/fetchLayoutedModel` LSP request now returns the same data as `layoutedModel()`: views are auto-layouted and manual layouts are in `manualLayouts`. Use `LikeC4Model.create(model).view(id).$layouted` to get a view with manual layout applied.

- [#3366](https://github.com/likec4/likec4/pull/3366) [`c313fb0`](https://github.com/likec4/likec4/commit/c313fb0ad5428e6cec5f752dcdf0d290a686b0dc) Thanks [@edeak-jsq](https://github.com/edeak-jsq)! - Model diffs: apply, discard and safe delete, see [discussion #1192](https://github.com/likec4/likec4/discussions/1192):
  
  - Apply or discard a diff: the `add` blocks are merged into the element definitions of the model files. Code actions in the editor, `likec4 diff list`, and `likec4 diff apply|discard [--dry-run]`.
  - Overlapping diffs (both change the same element or relationship, or one depends on the other) are reported on both diffs and never resolved automatically: applying an overlapping diff needs a confirmation (`--accept-overlaps`). Other diffs are never edited; the diffs an edit breaks are reported.
  - Safe delete: remove an element and everything that references it in one edit, with a dry run that reports relationships, deployed instances, affected views and orphans. Code action in the editor, `likec4 safe-delete [--dry-run]`, and the MCP tools `removal-impact` and `list-diffs`.

- [#3493](https://github.com/likec4/likec4/pull/3493) [`0da542e`](https://github.com/likec4/likec4/commit/0da542e11708825061395fa25b91a1236ed9241e) Thanks [@davydkov](https://github.com/davydkov)! - `likec4 validate` prints warnings and accepts `--max-warnings <n>` to fail when there are more than `n` warnings, so CI can fail on any warning with `--max-warnings 0`. Without the flag, warnings do not change the result or the exit code. JSON output adds `warnings`, `maxWarnings`, and `totalWarnings`/`filteredWarnings` stats; `--file` limits warnings the same way as errors.
  
  `LikeC4` adds `getWarnings()`, which returns validation warnings in the same shape as `getErrors()`.
- Updated dependencies [[`ac998d8`](https://github.com/likec4/likec4/commit/ac998d80731e01ffed58b9c7e779fc79a51abc80), [`615a6d1`](https://github.com/likec4/likec4/commit/615a6d194299331fe361ae52087e638b590389a7), [`dcf8fef`](https://github.com/likec4/likec4/commit/dcf8fef824432db03c19ea5e30e218d7c2790e38), [`334f3b2`](https://github.com/likec4/likec4/commit/334f3b224663336ac822fa0f631fd8455dc459b7), [`129495d`](https://github.com/likec4/likec4/commit/129495d8a8b24a3189c5fdf84886ab7d4eb37b09), [`aaa53f4`](https://github.com/likec4/likec4/commit/aaa53f42e7e3d20aa0cc85b7c63b4d2b1753738c), [`2f29031`](https://github.com/likec4/likec4/commit/2f29031acc36016d77502734923a0ef585051943), [`aa82a7c`](https://github.com/likec4/likec4/commit/aa82a7c36f62ecf11c38ff567a18539eece001fa), [`5918048`](https://github.com/likec4/likec4/commit/5918048ad85879b8dfd595c5cdfe49ce07db9d17), [`773bd9c`](https://github.com/likec4/likec4/commit/773bd9ce38ec781849cd2d941b59b5ea1468af76), [`a3558b3`](https://github.com/likec4/likec4/commit/a3558b394d62f44047c38d17c1f71308c55e5251), [`3928222`](https://github.com/likec4/likec4/commit/3928222677937716bec5fe3f0999362cbba0dd27), [`c5eaa85`](https://github.com/likec4/likec4/commit/c5eaa85423a74f43f3e233e3c2db5aade1b9ed12), [`15a32b8`](https://github.com/likec4/likec4/commit/15a32b8c4b32dd327a4e1d9a644a7e35607d876b), [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f), [`fa426c4`](https://github.com/likec4/likec4/commit/fa426c42d456da772cba5d8f5735fd99885d8c3f), [`3a4bb8b`](https://github.com/likec4/likec4/commit/3a4bb8bd62ff1ce2af560d6280622cd5908395c6), [`b7ebce3`](https://github.com/likec4/likec4/commit/b7ebce3c1cdd0f9d92ff284a82e09e07b76f935d), [`5d6ba6b`](https://github.com/likec4/likec4/commit/5d6ba6bc428fdbf6a224cdb2b65187ca162d8a45), [`6756c79`](https://github.com/likec4/likec4/commit/6756c790d86400b5b5dd2db7a749fe0c3ce0ab26), [`9d25f39`](https://github.com/likec4/likec4/commit/9d25f392183b02c5bb962af3a30065a986352501), [`d00fa0c`](https://github.com/likec4/likec4/commit/d00fa0ce7ed3402c087a4e6e6d58cb1451ea2b9e), [`ca1ba7b`](https://github.com/likec4/likec4/commit/ca1ba7b20116671ac1d2c3a71408d5e504e21989), [`c313fb0`](https://github.com/likec4/likec4/commit/c313fb0ad5428e6cec5f752dcdf0d290a686b0dc), [`9e106b8`](https://github.com/likec4/likec4/commit/9e106b8d205b589d49e9c72d2a80dcdfb74a4aa1), [`c15d556`](https://github.com/likec4/likec4/commit/c15d5560eeb5ac41f95bf2ccf96b0665437d6c69), [`75e32e1`](https://github.com/likec4/likec4/commit/75e32e1e11cdcac0879357438eb22e03e5bb66e6), [`d1f5178`](https://github.com/likec4/likec4/commit/d1f51781912a64284403e707f734379699acc385), [`74005d3`](https://github.com/likec4/likec4/commit/74005d3269b8b73b22800bf24d92bfacbcf96889), [`e3d12de`](https://github.com/likec4/likec4/commit/e3d12deba102c952f9611529f058af3c122fe85f)]:
  - @likec4/language-server@1.61.0
  - @likec4/config@1.61.0
  - @likec4/core@1.61.0
  - @likec4/generators@1.61.0
  - @likec4/layouts@1.61.0
  - @likec4/log@1.61.0

## 1.60.0

### Patch Changes

- Updated dependencies [[`1fb8e00`](https://github.com/likec4/likec4/commit/1fb8e00a8324bcd4a691025b6228e445150dcc6a), [`3e1abd7`](https://github.com/likec4/likec4/commit/3e1abd7365dfc2d2fa749415fbef64580ef71c75), [`1c22fb0`](https://github.com/likec4/likec4/commit/1c22fb0bc42d9a0c7a9411efba39546aeeb55437), [`a25fcfa`](https://github.com/likec4/likec4/commit/a25fcfae8e47f3c5c3189b3e534a9c9be4a6aead), [`feb3f4e`](https://github.com/likec4/likec4/commit/feb3f4e4cacb9f456161145f97aeed7143160599), [`1332900`](https://github.com/likec4/likec4/commit/1332900ecc79a10aaa81c5aef2334c6a018974dc), [`2bf291e`](https://github.com/likec4/likec4/commit/2bf291e6deec01c679e62c881a394eb9a53c51cd), [`57c70ef`](https://github.com/likec4/likec4/commit/57c70ef0952cae0c31d53ef6f266495e92a7661c), [`3e1abd7`](https://github.com/likec4/likec4/commit/3e1abd7365dfc2d2fa749415fbef64580ef71c75)]:
  - @likec4/language-server@1.60.0
  - @likec4/generators@1.60.0
  - @likec4/core@1.60.0
  - @likec4/layouts@1.60.0
  - @likec4/config@1.60.0
  - @likec4/log@1.60.0

## 1.59.4

### Patch Changes

- Updated dependencies [[`4e6ee7a`](https://github.com/likec4/likec4/commit/4e6ee7afc526f3dcacd2b5fb03c9d669c3b78cad), [`add966b`](https://github.com/likec4/likec4/commit/add966b37a0df38e57b84181c3d67f973c099dd2), [`d26c5e4`](https://github.com/likec4/likec4/commit/d26c5e44a9b356cfff6b7105219db06fb7824ff8), [`57c097c`](https://github.com/likec4/likec4/commit/57c097c53acdc28347922763aa39e96c3d4d8a5d), [`f0f3ec6`](https://github.com/likec4/likec4/commit/f0f3ec65212ff0bd0e7d2849d11bebeeeb070c90), [`4b59d64`](https://github.com/likec4/likec4/commit/4b59d6464a2ff347ffc6380037f5c5899a38b5de), [`4caa142`](https://github.com/likec4/likec4/commit/4caa14264512d852e2ec115b99abbf4fd51d6abc)]:
  - @likec4/core@1.59.4
  - @likec4/language-server@1.59.4
  - @likec4/generators@1.59.4
  - @likec4/config@1.59.4
  - @likec4/layouts@1.59.4
  - @likec4/log@1.59.4
  - @likec4/icons@1.46.4

## 1.59.3

### Patch Changes

- [#3182](https://github.com/likec4/likec4/pull/3182) [`d1099dd`](https://github.com/likec4/likec4/commit/d1099dd4cd14ab0aec891eb66622f0c070530345) Thanks [@luantaraschi](https://github.com/luantaraschi)! - `likec4 validate --file` now counts every file matched by the filter in `filteredFiles`, including files with no diagnostics. It previously counted only files that carried errors, so a clean matched file reported `filteredFiles: 0`.
- Updated dependencies [[`17c73c1`](https://github.com/likec4/likec4/commit/17c73c18f317641f14d339b70deb76bb3c20d4b2), [`0888635`](https://github.com/likec4/likec4/commit/0888635f3269978599d0fd724529f876332b362c), [`39dc9cf`](https://github.com/likec4/likec4/commit/39dc9cfc729d2e92d9dd0bb4553ed5abca0a3e5d), [`dc7eba2`](https://github.com/likec4/likec4/commit/dc7eba24559706f2e41ee5f8bfd66e79363de435), [`945ac39`](https://github.com/likec4/likec4/commit/945ac390524a93df4a0a22670e73686d42c662c2), [`603d274`](https://github.com/likec4/likec4/commit/603d2747f3a1c46c1cf84857b637c1fe56f511f9), [`bdefe0b`](https://github.com/likec4/likec4/commit/bdefe0b4983a86518bf4a5359bd5ba1511c8473a), [`31d2e10`](https://github.com/likec4/likec4/commit/31d2e101937d178155e9764eaa2b5ad773fc1a0b), [`797907a`](https://github.com/likec4/likec4/commit/797907a50098c64f50c22ec301183140c38ac33f), [`260ac73`](https://github.com/likec4/likec4/commit/260ac730bdfdeb5a27d4a23497b14ad3e2670de6), [`8a4a690`](https://github.com/likec4/likec4/commit/8a4a6905d5cfd63c1c2e443ea93ad86aba474d5e), [`5b09f1d`](https://github.com/likec4/likec4/commit/5b09f1d2880664635f40b2fb21781332144e75c9), [`d3d597a`](https://github.com/likec4/likec4/commit/d3d597ad1cdfe3b8735744353518339c794b8d28), [`61677a8`](https://github.com/likec4/likec4/commit/61677a8e5861f36c12e4f379f1623d9af455fa30)]:
  - @likec4/language-server@1.59.3
  - @likec4/core@1.59.3
  - @likec4/generators@1.59.3
  - @likec4/config@1.59.3
  - @likec4/layouts@1.59.3
  - @likec4/log@1.59.3
  - @likec4/icons@1.46.4

## 1.59.2

### Patch Changes

- Updated dependencies [[`1d2575a`](https://github.com/likec4/likec4/commit/1d2575a8abf1cdf48dde3e5f509a087b855b18f4), [`4b5deac`](https://github.com/likec4/likec4/commit/4b5deac079439b3b6b3dd6eefa78acda2af6ea42)]:
  - @likec4/language-server@1.59.2
  - @likec4/config@1.59.2
  - @likec4/core@1.59.2
  - @likec4/generators@1.59.2
  - @likec4/layouts@1.59.2
  - @likec4/log@1.59.2
  - @likec4/icons@1.46.4

## 1.59.1

### Patch Changes

- Updated dependencies [[`3db77c8`](https://github.com/likec4/likec4/commit/3db77c8ee4134e211019c2c7571b1c188910951d)]:
  - @likec4/language-server@1.59.1
  - @likec4/config@1.59.1
  - @likec4/core@1.59.1
  - @likec4/generators@1.59.1
  - @likec4/layouts@1.59.1
  - @likec4/log@1.59.1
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

- Updated dependencies [[`76ef007`](https://github.com/likec4/likec4/commit/76ef007fd2fb0c6d52cedcdb3ef048a9f2a624c4), [`0994577`](https://github.com/likec4/likec4/commit/09945775fb0c4c64b79eae6f17ee0abce92ef8f1), [`196988d`](https://github.com/likec4/likec4/commit/196988d8a8fbbc3841200971233be6bda2b517be), [`9b9727f`](https://github.com/likec4/likec4/commit/9b9727fcd1201296c4d7e09f7446edd38669328a), [`d0a05fe`](https://github.com/likec4/likec4/commit/d0a05fe8e29105444762542c78c9861a13bfaff0), [`1814846`](https://github.com/likec4/likec4/commit/1814846f629971cec2a392222ab00c42abea47ed), [`061e687`](https://github.com/likec4/likec4/commit/061e6872ee80b1381d3ec047663a22d1ebe6bab5), [`56d26c1`](https://github.com/likec4/likec4/commit/56d26c1baec4b2ce78a31d22339b90d62452c901)]:
  - @likec4/language-server@1.59.0
  - @likec4/core@1.59.0
  - @likec4/layouts@1.59.0
  - @likec4/generators@1.59.0
  - @likec4/config@1.59.0
  - @likec4/log@1.59.0
  - @likec4/icons@1.46.4

## 1.57.1

### Patch Changes

- Updated dependencies [[`f2c0b57`](https://github.com/likec4/likec4/commit/f2c0b57485e912e85a986d5f89408a6039538ecc), [`8ad28c7`](https://github.com/likec4/likec4/commit/8ad28c777c76f294483c352180c7e3ea037eddfd), [`e2ad89e`](https://github.com/likec4/likec4/commit/e2ad89e6206af2ea51ac5b6dcf4aceee2e1e4dfc), [`75e1510`](https://github.com/likec4/likec4/commit/75e1510def804bf9931bf222b03d1034e1181d04)]:
  - @likec4/core@1.57.1
  - @likec4/language-server@1.57.1
  - @likec4/config@1.57.1
  - @likec4/generators@1.57.1
  - @likec4/layouts@1.57.1
  - @likec4/log@1.57.1
  - @likec4/icons@1.46.4

## 1.57.0

### Patch Changes

- Updated dependencies [[`b7ff481`](https://github.com/likec4/likec4/commit/b7ff48171a0812978857af3f9edbffc6bdfeac9f), [`1c70ea0`](https://github.com/likec4/likec4/commit/1c70ea023adb628457269d8a9d932b88d4bc2887), [`9637876`](https://github.com/likec4/likec4/commit/96378760c468d10810d769fcfc7dcf6fef0dfc03), [`783155b`](https://github.com/likec4/likec4/commit/783155bba49ec60485af2c7f420fbb28e893955c), [`311b93d`](https://github.com/likec4/likec4/commit/311b93de360556b9583b901c5ad3d6692b9c9f03), [`35ba3f6`](https://github.com/likec4/likec4/commit/35ba3f637e45fc1072646f646b3442b3235cc29d)]:
  - @likec4/layouts@1.57.0
  - @likec4/language-server@1.57.0
  - @likec4/generators@1.57.0
  - @likec4/core@1.57.0
  - @likec4/config@1.57.0
  - @likec4/log@1.57.0
  - @likec4/icons@1.46.4

## 1.56.0

### Patch Changes

- Updated dependencies [[`935f6bb`](https://github.com/likec4/likec4/commit/935f6bb3fc42b88669bd8af65947a201f8e3d490), [`af34764`](https://github.com/likec4/likec4/commit/af3476421fd8938a897240ad6fd1c70068d1e070), [`ace5b2e`](https://github.com/likec4/likec4/commit/ace5b2e5cd261f47bd2e93b6f495e2122ceef16d), [`5f46082`](https://github.com/likec4/likec4/commit/5f460821526d851ef3bbf8be5a2bd749c2df6a8a)]:
  - @likec4/language-server@1.56.0
  - @likec4/log@1.56.0
  - @likec4/core@1.56.0
  - @likec4/config@1.56.0
  - @likec4/generators@1.56.0
  - @likec4/layouts@1.56.0

## 1.55.1

### Patch Changes

- Updated dependencies [[`41ee8b7`](https://github.com/likec4/likec4/commit/41ee8b715fabecf8022a3440c971adeea1e8f9a3)]:
  - @likec4/language-server@1.55.1
  - @likec4/core@1.55.1
  - @likec4/config@1.55.1
  - @likec4/generators@1.55.1
  - @likec4/layouts@1.55.1
  - @likec4/log@1.55.1

## 1.55.0

### Patch Changes

- [#2877](https://github.com/likec4/likec4/pull/2877) [`51adb85`](https://github.com/likec4/likec4/commit/51adb85ad1097cdd4c95f9082533c8b33b124a42) Thanks [@davydkov](https://github.com/davydkov)! - Extract MCP server and tools to `@likec4/mcp` package. This will allow us to reuse MCP server and tools in other projects, and also will make the codebase cleaner and more modular.

- Updated dependencies [[`6b87578`](https://github.com/likec4/likec4/commit/6b87578486c821fdc1060d69867a10f3c7e6ca9b), [`f684e2f`](https://github.com/likec4/likec4/commit/f684e2fb59745fe62ac2b43c68f1e453ab884cc8), [`347b48f`](https://github.com/likec4/likec4/commit/347b48f7bb67e0a480e231d57c4feeca09b32383), [`9834ebb`](https://github.com/likec4/likec4/commit/9834ebbfa32bdcb40710aac9038839e9da70031e), [`c0048b6`](https://github.com/likec4/likec4/commit/c0048b6ca156508c893e072dfbf9d75bbe4dd8ad), [`51adb85`](https://github.com/likec4/likec4/commit/51adb85ad1097cdd4c95f9082533c8b33b124a42), [`9687f89`](https://github.com/likec4/likec4/commit/9687f8974309de08001db3699e8712c7beac2b07)]:
  - @likec4/core@1.55.0
  - @likec4/language-server@1.55.0
  - @likec4/config@1.55.0
  - @likec4/generators@1.55.0
  - @likec4/layouts@1.55.0
  - @likec4/log@1.55.0

## 1.54.0

### Patch Changes

- [`15e92a4`](https://github.com/likec4/likec4/commit/15e92a4a62c67a7c4e0130011fadb67decd13c31) Thanks [@davydkov](https://github.com/davydkov)! - Don't cache LikeC4 instances in globalThis (leave it up to the user to do it if they want to)

- Updated dependencies [[`302f020`](https://github.com/likec4/likec4/commit/302f020e4e892d94159255a876da0119f9c8d9c9), [`b6f6a35`](https://github.com/likec4/likec4/commit/b6f6a35aff00e141c8f0a04686579b08773c2d7b), [`06ca18f`](https://github.com/likec4/likec4/commit/06ca18f9f0d69602917ff90b65e165bd8edffb25)]:
  - @likec4/language-server@1.54.0
  - @likec4/generators@1.54.0
  - @likec4/config@1.54.0
  - @likec4/core@1.54.0
  - @likec4/layouts@1.54.0
  - @likec4/log@1.54.0

## 1.53.0

### Patch Changes

- [#2785](https://github.com/likec4/likec4/pull/2785) [`eddfe46`](https://github.com/likec4/likec4/commit/eddfe462b49d8dd598db443259bc2ba0820b76f1) Thanks [@davydkov](https://github.com/davydkov)! - Fix logger initialization defaults and environment detection

- [#2790](https://github.com/likec4/likec4/pull/2790) [`9a3fa0b`](https://github.com/likec4/likec4/commit/9a3fa0bfd78dfbbd0fa9b26f2f872445c5b9ddcf) Thanks [@davydkov](https://github.com/davydkov)! - Improve `likec4 validate` CLI command:

  - Fix exit code (now properly exits with 1 on validation failure)
  - Add `--json` flag for structured JSON output
  - Add `--file` flag to filter errors to specific files
  - Add `--no-layout` flag to skip layout drift checks
  - Add success/failure summary messages
  - Add `--project` support for multi-project workspaces

- Updated dependencies [[`d4aa31a`](https://github.com/likec4/likec4/commit/d4aa31ac1c1f14381a35f59d00880e75c7a4332e), [`22cde07`](https://github.com/likec4/likec4/commit/22cde07331a7d375d30c1220a1603576e8438735), [`bb95d5a`](https://github.com/likec4/likec4/commit/bb95d5a601f630b0d8deb73ac4e83191b00a33c1), [`cf5acbc`](https://github.com/likec4/likec4/commit/cf5acbcb8410cd66342e39a490fcfd9d91619916), [`39df42e`](https://github.com/likec4/likec4/commit/39df42e69d11a74cfbda94258321860d9437a3f7)]:
  - @likec4/generators@1.53.0
  - @likec4/config@1.53.0
  - @likec4/core@1.53.0
  - @likec4/language-server@1.53.0
  - @likec4/layouts@1.53.0
  - @likec4/log@1.53.0

## 1.52.0

### Minor Changes

- [#2667](https://github.com/likec4/likec4/pull/2667) [`2c6a43d`](https://github.com/likec4/likec4/commit/2c6a43da4552dbd40473effba65c7b04e165a7f3) Thanks [@m9810223](https://github.com/m9810223)! - Add `likec4 format` (alias `fmt`) CLI command for formatting `.c4` source files

  - `@likec4/language-server` — add `format()` method to `LikeC4LanguageServices` with `projectIds`/`documentUris` filtering and LSP formatting options
  - `@likec4/language-services` — add `format()` method to `LikeC4` facade, translating project name strings to `ProjectId`
  - `likec4` — add `format` CLI command with `--check` mode for CI, `--project` and `--files` filtering

### Patch Changes

- Updated dependencies [[`2c6a43d`](https://github.com/likec4/likec4/commit/2c6a43da4552dbd40473effba65c7b04e165a7f3), [`4d579d6`](https://github.com/likec4/likec4/commit/4d579d6990bd3f59fb8420d2adb0e246fd9dfdcc), [`a80d2e8`](https://github.com/likec4/likec4/commit/a80d2e85c8c508236262156d4ef45e28750c295c), [`aab9343`](https://github.com/likec4/likec4/commit/aab9343f0e149d978915a13429ff367dc284937b), [`bc47423`](https://github.com/likec4/likec4/commit/bc474235cf31a7d42e8c4f25328a698bb7edefe3)]:
  - @likec4/language-server@1.52.0
  - @likec4/config@1.52.0
  - @likec4/generators@1.52.0
  - @likec4/core@1.52.0
  - @likec4/layouts@1.52.0
  - @likec4/log@1.52.0

## 1.51.0

### Patch Changes

- Updated dependencies [[`70e0f7d`](https://github.com/likec4/likec4/commit/70e0f7db20c0945d37a6b2f77ad9722abf4706ce), [`026ef4a`](https://github.com/likec4/likec4/commit/026ef4ab673f07669f460d4b075918f5045ecddd)]:
  - @likec4/language-server@1.51.0
  - @likec4/core@1.51.0
  - @likec4/config@1.51.0
  - @likec4/generators@1.51.0
  - @likec4/layouts@1.51.0
  - @likec4/log@1.51.0

## 1.50.0

### Patch Changes

- Updated dependencies [[`fe468d8`](https://github.com/likec4/likec4/commit/fe468d830544e6f0051ea2203ab137d46932d11e), [`871f134`](https://github.com/likec4/likec4/commit/871f134911d3a1313c62fb002f2834e94dc305d0), [`68ab5f6`](https://github.com/likec4/likec4/commit/68ab5f6652b43f2f6e52fd3cd2736cdc3672e3cf), [`68ab5f6`](https://github.com/likec4/likec4/commit/68ab5f6652b43f2f6e52fd3cd2736cdc3672e3cf), [`5ce02f8`](https://github.com/likec4/likec4/commit/5ce02f8e1fa437c3f7597a546ae3b08515712ac1), [`0587b66`](https://github.com/likec4/likec4/commit/0587b6609ec9eb372aa3ff8eae2fd3a82c789144)]:
  - @likec4/core@1.50.0
  - @likec4/config@1.50.0
  - @likec4/language-server@1.50.0
  - @likec4/generators@1.50.0
  - @likec4/layouts@1.50.0
  - @likec4/log@1.50.0

## 1.49.0

### Patch Changes

- [#2624](https://github.com/likec4/likec4/pull/2624) [`507bab3`](https://github.com/likec4/likec4/commit/507bab30cf9e30450cedfc4b27f67718a387b2e7) Thanks [@davydkov](https://github.com/davydkov)! - Enhanced hover tooltips in editor now show relationship counts and clickable links to views containing the element

- Updated dependencies [[`3f28e65`](https://github.com/likec4/likec4/commit/3f28e65162d895a5afd3b61e3dcf1c0c9d67c661), [`f42c046`](https://github.com/likec4/likec4/commit/f42c046cd4bf1a3f4037cb2020268e729f018300), [`507bab3`](https://github.com/likec4/likec4/commit/507bab30cf9e30450cedfc4b27f67718a387b2e7), [`39447c5`](https://github.com/likec4/likec4/commit/39447c5f59ce2466cc7a01f7bc5aaef4cb6fcb45), [`12d472b`](https://github.com/likec4/likec4/commit/12d472b19f75a400fb4452cfb9d1be9392792118), [`e10ea04`](https://github.com/likec4/likec4/commit/e10ea04bd2119b83cbd4c625640e63cd6e3f2e96), [`731a6cb`](https://github.com/likec4/likec4/commit/731a6cb278ef6bc06280bf1ba3b2d8f79c7d7fe6), [`1c6e427`](https://github.com/likec4/likec4/commit/1c6e4273d96774b5c5c7ee52047539e15bb265e2)]:
  - @likec4/config@1.49.0
  - @likec4/core@1.49.0
  - @likec4/language-server@1.49.0
  - @likec4/generators@1.49.0
  - @likec4/layouts@1.49.0
  - @likec4/log@1.49.0
