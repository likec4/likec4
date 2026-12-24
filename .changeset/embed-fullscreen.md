---
'@likec4/diagram': patch
'@likec4/spa': patch
'likec4': patch
---

Views embedded with an `<iframe>` have a full screen button, which opens the diagram with pan and zoom. On another domain the iframe needs `allow="fullscreen"`, as in the snippet of the Share dialog. Closes [#3101](https://github.com/likec4/likec4/issues/3101).
