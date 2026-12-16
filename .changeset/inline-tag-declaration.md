---
'likec4': patch
'@likec4/language-server': patch
'@likec4/language-services': patch
'likec4-vscode': patch
---

Tags no longer have to be declared in the specification upfront. Using a tag that is not declared yet, for example `#deprecated` on an element, declares it inline and adds it to the specification. Declare tags in the specification when you need to assign them a color; a specification declaration takes precedence over inline uses.
