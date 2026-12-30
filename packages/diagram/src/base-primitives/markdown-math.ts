import { MantineContext } from '@mantine/core'
import { type RefObject, useContext, useEffect, useLayoutEffect, useMemo, useSyncExternalStore } from 'react'
import { decodeEntities } from '../utils/html-entities'

export type TexRenderer = (tex: string, displayMode: boolean) => string

/**
 * Matches formulas in the sanitized HTML from `markdownToHtml` (`@likec4/core`).
 * The content is only text: `<` is always encoded.
 */
const mathRe = /<code class="language-math math-(inline|display)">([^<]*)<\/code>/g

function hasMath(html: string): boolean {
  return html.includes('<code class="language-math math-')
}

/**
 * Replaces formulas in the HTML from `markdownToHtml` with the output of the given renderer
 */
export function renderMarkdownMath(html: string, render: TexRenderer): string {
  return html.replace(
    mathRe,
    (_match, mode: string, tex: string) => render(decodeEntities(tex), mode === 'display'),
  )
}

type RendererModule = typeof import('./markdown-math-renderer')

let renderer: RendererModule | null = null
let loading: Promise<void> | null = null
const listeners = new Set<() => void>()

function loadRenderer(): Promise<void> {
  loading ??= import('./markdown-math-renderer').then(
    module => {
      renderer = module
      listeners.forEach(listener => listener())
    },
    error => {
      // Formulas stay as TeX source, next block with a formula tries again
      loading = null
      console.error('Failed to load the renderer of formulas', error)
    },
  )
  return loading
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const getRenderer = () => renderer
const getServerRenderer = () => null

/**
 * Renders formulas in the HTML from `markdownToHtml`, to be set on the element of the given ref.
 * The TeX renderer is loaded with the first formula; until then formulas are shown as TeX source.
 */
export function useMarkdownMath(html: string, ref: RefObject<HTMLElement | null>): string {
  const needsRenderer = hasMath(html)
  const module = useSyncExternalStore(subscribe, getRenderer, getServerRenderer)
  // Not `useMantineStyleNonce`, it throws without the provider
  const nonce = useContext(MantineContext)?.getStyleNonce?.()

  useEffect(() => {
    if (needsRenderer) {
      void loadRenderer()
    }
  }, [needsRenderer])

  // Before paint, formulas have no layout without styles
  useLayoutEffect(() => {
    if (needsRenderer && module && ref.current) {
      module.injectMathStyles(ref.current, nonce)
    }
  }, [needsRenderer, module, nonce, ref])

  return useMemo(
    () => needsRenderer && module ? renderMarkdownMath(html, module.renderTex) : html,
    [needsRenderer, module, html],
  )
}
