---
'likec4-vscode': patch
'@likec4/language-server': patch
'@likec4/language-services': patch
'likec4': patch
---

The VSCode extension keeps computed layouts on disk: they are available after a restart, and the editor, the MCP server and PNG export do not compute the same layouts again.
