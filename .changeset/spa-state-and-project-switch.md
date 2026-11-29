---
'likec4': patch
'@likec4/diagram': patch
---

Faster and more predictable app navigation:

- Switching between projects now fits the diagram of the new project, instead of keeping the zoom and position of the previous one when both views have the same id (for example `index`)
- The app re-renders less: pages subscribe only to the data they show
- The sidebar with the diagrams tree is removed; use search (`Ctrl+K` / `/`) or the project overview to open views
- An unknown project in the URL shows "not found" instead of silently opening the first project
- Browser tab title shows the view and the project
- `LikeC4Diagram` and `StaticLikeC4Diagram` accept a `projectId` prop, and the `navigateTo` event includes the project id
- `IconRendererProvider` can be nested: the inner renderer is used first, and falls back to the outer one
- Fixed types of `likec4:*` virtual modules (`likec4/vite-plugin/modules`), where `LikeC4Model` resolved to `any`
