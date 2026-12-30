/**
 * Embeds styles and fonts of KaTeX as strings, to load them on demand together with KaTeX
 * (see `src/base-primitives/markdown-math-renderer.ts`).
 *
 * Fonts are separated from the rest: `@font-face` works only in the document, but rules must be in the shadow root.
 * Only WOFF2 is taken, every supported browser can read it.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'

const katexCssPath = createRequire(import.meta.url).resolve('katex/dist/katex.min.css')
const katexCss = readFileSync(katexCssPath, 'utf-8')

const fontFaceRe = /@font-face\s*\{[^}]*\}/g

const fontFaces = (katexCss.match(fontFaceRe) ?? []).map(fontFace => {
  const woff2 = /url\(([^)]+\.woff2)\)/.exec(fontFace)?.[1]
  if (!woff2) {
    throw new Error(`No WOFF2 in ${fontFace}`)
  }
  const base64 = readFileSync(resolve(dirname(katexCssPath), woff2)).toString('base64')
  return fontFace.replace(/src:[^;}]+/, `src:url(data:font/woff2;base64,${base64}) format("woff2")`)
})
const rules = katexCss.replace(fontFaceRe, '')

if (fontFaces.length === 0 || /url\((?!data:)/.test(rules + fontFaces.join(''))) {
  throw new Error(`Unexpected styles in ${katexCssPath}`)
}

writeFileSync(
  'src/base-primitives/katex-styles.generated.ts',
  `export const katexFontsCss: string = ${JSON.stringify(fontFaces.join('\n'))}

export const katexRulesCss: string = ${JSON.stringify(rules)}
`,
  'utf-8',
)
