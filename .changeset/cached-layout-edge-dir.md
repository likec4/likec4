---
'@likec4/core': patch
---

Preserve cached edge direction when restoring a layouted view from cache, so bidirectional deployment edges with `dir: 'both'` do not produce false `direction-changed` drifts after a cache hit.
