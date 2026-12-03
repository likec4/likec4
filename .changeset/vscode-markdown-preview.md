---
'likec4-vscode': patch
---

Add experimental (opt-in via `likec4.markdownPreview.enabled`, off by default) support for rendering ```` ```likec4-view ```` fenced code blocks inside VS Code's built-in classic Markdown preview, reusing the active LikeC4 language server and supporting `mkdocs-likec4` block syntax (`project=`, `browser=`, `dynamic-variant=`, `color-scheme=`) with instant static SVG placeholders, visible loading/error states, stale-state preservation on `.c4` errors, live updates on unsaved `.c4` edits, configuration settings (`likec4.markdownPreview.{enabled,colorScheme,maxHeight,maxModelBytes,panZoom}`), and VS Code Web support.
