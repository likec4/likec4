import katex from 'katex'
import { katexFontsCss, katexRulesCss } from './katex-styles.generated'

/**
 * Renders TeX to HTML of KaTeX. Invalid TeX is rendered as its source in the error color.
 *
 * This module contains KaTeX with its styles and fonts, and is loaded on demand (see `markdown-math.ts`),
 * do not import it statically.
 */
export function renderTex(tex: string, displayMode: boolean): string {
  return katex.renderToString(tex, {
    displayMode,
    throwOnError: false,
    // No links, images, or custom attributes from TeX
    trust: false,
    // No console warnings about non-LaTeX input, for example Unicode text
    strict: 'ignore',
  })
}

function appendStyle(target: Node, id: 'fonts' | 'rules', css: string, nonce: string | undefined) {
  const style = (target.ownerDocument ?? document).createElement('style')
  style.setAttribute('data-likec4-math', id)
  if (nonce) {
    style.setAttribute('nonce', nonce)
  }
  style.textContent = css
  target.appendChild(style)
}

/**
 * Adds styles of formulas, once per document and per shadow root.
 * Fonts go to the document, as `@font-face` is ignored inside a shadow root.
 */
export function injectMathStyles(element: Element, nonce?: string | undefined): void {
  const { head } = element.ownerDocument
  if (!head.querySelector('style[data-likec4-math="fonts"]')) {
    appendStyle(head, 'fonts', katexFontsCss, nonce)
  }
  const root = element.getRootNode()
  const target = root instanceof ShadowRoot ? root : head
  if (!target.querySelector('style[data-likec4-math="rules"]')) {
    appendStyle(target, 'rules', katexRulesCss, nonce)
  }
}
