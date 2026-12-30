---
'likec4': patch
'@likec4/spa': patch
'@likec4/config': patch
'@likec4/core': patch
'@likec4/diagram': patch
'@likec4/language-server': patch
'@likec4/language-services': patch
---

Markdown files of a project can be indexed together with its model. Add `docs` to the project config: `"docs": {}` takes the `docs` folder, `docs.include` other files. The Vite plugin provides the docs, their `[[element]]` and `[[view:id]]` links, and which docs mention an element or a view, as `likec4:docs`, and their texts as HTML, as `likec4:docs-content`: each doc is loaded when it is opened.

The new interface (`/next`) shows them: a "Docs" tab in the left panel, a doc in place of the diagram, and "Mentioned in docs" in the inspector of an element. Relative links between docs and images from the project folder work. A generated website contains the full texts of the docs, and their images.
