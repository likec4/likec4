---
'@likec4/core': patch
'@likec4/language-server': patch
'@likec4/diagram': patch
'likec4-vscode': patch
---

Clicking a relative source link in the VS Code diagram preview now opens the file next to the preview and selects its `#L10-L30` line range. Relative links resolve through the language server, so `./` and `../` paths follow the declaring file, other paths follow the project folder, and targets outside the workspace are rejected. Missing files show a message.
