---
'@likec4/language-server': patch
---

The "Convert to Markdown" quick fix keeps the text of strings with escapes: `'C:\\temp'` lost its backslash, and a string with three escaped quotes in a row became an invalid one
