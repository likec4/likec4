---
'@likec4/core': patch
'@likec4/diagram': patch
'likec4': patch
---

UI customization can override how Markdown values are rendered with `markdownToHtml`, for example to highlight additional code block languages or render custom blocks. Call the provided `render(markdown, { highlight })` to keep the built-in renderer with your own syntax highlighting.
