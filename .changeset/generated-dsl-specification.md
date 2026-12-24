---
'@likec4/generators': patch
---

Generated LikeC4 DSL is valid for models with tags that have no color: `likec4.toDSL()` printed the color LikeC4 assigned to them, such as `color tomato`, and the output could not be parsed. Relationship kinds keep their title, description, tags, links and `multiple`
