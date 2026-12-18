---
'@likec4/core': patch
'@likec4/config': patch
'@likec4/language-server': patch
---

Make model diff application safe:

- Preserve required cross-project `import` statements in destination files when applying model diffs, and prevent relations with imported sources from being written into imported project files.
- Add `modelDiffs` project configuration (`excludeFromApply`, `defaultModelFile`, `defaultViewsFile`) to protect files from diff application and fail safely on ambiguous destinations.
- Keep imported participants in dynamic compare views and preserve imported references in diff sanitization.
