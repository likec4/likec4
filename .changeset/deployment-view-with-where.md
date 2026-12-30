---
'@likec4/core': patch
---

In deployment views, when a relationship is drawn to a deployment node because its endpoint is not in the view, `where` conditions on `source` and `target` now also match that deployment node in `include` and `exclude`, as they already did in `with { … }`. For example, `exclude * -> * where target.kind is dbserver` now removes a relationship drawn to a `dbserver` node. Conditions on the relationship's own endpoints still match, and `with` now also applies to them, as in `where target.tag is #workload`.
