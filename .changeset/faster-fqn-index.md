---
'@likec4/language-server': patch
---

Faster validation of large workspaces. Checking elements for duplicate names no longer re-scans every document of the project for each element, so validation time grows linearly with the model size.
