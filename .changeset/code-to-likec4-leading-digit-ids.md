---
'likec4': patch
---

The `code-to-likec4` skill gives a file whose name starts with a digit, such as a Next.js `pages/404.tsx`, the identifier `n404`. The `_404` it used before broke every relationship to that file (`app.pages._404` reads as the `._` operator), so the generated model failed validation.
