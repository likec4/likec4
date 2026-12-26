---
'@likec4/core': patch
'@likec4/language-server': patch
'@likec4/diagram': patch
'likec4-vscode': patch
---

Clicking a relative source link in the VS Code diagram preview now opens the file next to the preview and selects its `#L10-L30` line range. The preview resolves the link through the language server when it is opened, so `./` and `../` paths follow the declaring file, other paths follow the project folder, and targets outside the workspace are rejected. Missing files show a message.
