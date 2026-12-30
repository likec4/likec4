---
'likec4': patch
'@likec4/cli-services': patch
'likec4-vscode': patch
---

`likec4 export png` and `export jpg` use the `variant` of each dynamic view when neither `--seq` nor `--no-seq` is given. A view with `variant sequence` was exported as a diagram. "Copy as PNG" and "Save as PNG" in VS Code do the same.
