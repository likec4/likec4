---
'likec4': patch
'@likec4/core': patch
'@likec4/diagram': patch
---

Static sites built with `likec4 build` load about 180 kB less JavaScript (gzip) at first. Search results, element details, the relationships browser, relationship details, the editor and highlighting of code blocks are loaded when they are used for the first time.

`RichText.html` (`likec4/core`, `@likec4/core`) returns code blocks without syntax highlighting. To highlight them, use `richText.renderHtml(markdownToHtml)`.
