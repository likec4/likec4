---
'likec4': patch
'@likec4/vite-plugin': patch
---

New experimental `--next` flag (`--try-next`) for `likec4 start` and `likec4 build` opens the next version of the UI, the docking shell: views open in tabs, with search, an inspector and docks. Several projects open on a workspace overview; a single project opens on its index view. "Share" copies a link that opens the tab as you see it: the view, the walkthrough step or the focus, the selection and the open panels. The same is set with `tryNext: true` in `likec4.app.config.ts` or in the options of the Vite plugin. Without the flag, the "Try new UI" button of `likec4 start` opens it from the current UI.
