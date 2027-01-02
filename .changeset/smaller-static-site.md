---
'likec4': patch
'@likec4/diagram': patch
---

Static sites built with `likec4 build` load about 80 kB less JavaScript (gzip). After a change of the model browsers download only the changed part of the app, libraries stay in the cache.
