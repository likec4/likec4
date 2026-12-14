---
'likec4': patch
---

The PlantUML preview now uses its own Kroki URL. Set `VITE_KROKI_PUML_SVG_URL` to choose it. If only `VITE_KROKI_D2_SVG_URL` is set and ends with `/d2/svg`, the PlantUML preview uses the same server with `/plantuml/svg`. Before, the PlantUML preview sent its source to the D2 URL and failed.
