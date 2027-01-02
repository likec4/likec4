---
'@likec4/language-server': patch
'@likec4/language-services': patch
'@likec4/mcp': patch
'likec4': patch
---

Added the `--cache-dir` option to `likec4 start`, `build`, `validate`, `export png`, `export jpg` and `mcp`, and to `likec4-mcp`. It keeps computed layouts on disk, so projects with thousands of views do not lay out all of them again.
