---
'@likec4/vite-plugin': patch
'likec4': patch
---

Workspace search now loads a lightweight, project-specific index instead of materializing the full layouted model in production builds. Development search continues to subscribe to the live model, and both paths preserve hot updates.
