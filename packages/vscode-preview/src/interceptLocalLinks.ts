/**
 * Intercepts clicks on links to local workspace files and routes them through
 * a callback instead of allowing default navigation.
 *
 * In VSCode webviews, a relative link resolves against the webview URL, so the
 * default navigation cannot open the file in the editor. The language server
 * resolves the target and the anchor carries it as `data-likec4-local-link`;
 * the extension host opens it.
 *
 * Mirrors interceptExternalLinks: left-click uses capture phase so it fires
 * before React's event system can stop propagation, and interactive elements
 * inside the anchor (the copy button) handle their own clicks.
 */

const interactiveSelector = 'button, [role="button"], input, select, textarea'
const localLinkSelector = 'a[data-likec4-local-link]'

export function handleLocalLinkClick(
  e: MouseEvent,
  openLocalLink: (url: string) => void,
): void {
  const target = e.target
  if (!target || typeof (target as Element).closest !== 'function') return

  const el = target as Element

  if (el.closest(interactiveSelector)) {
    if (el.closest(localLinkSelector)) {
      e.preventDefault()
    }
    return
  }

  const anchor = el.closest(localLinkSelector)
  if (!anchor) return
  const url = anchor.getAttribute('data-likec4-local-link')
  if (!url) return
  e.preventDefault()
  e.stopPropagation()
  openLocalLink(url)
}

export function interceptLocalLinks(
  openLocalLink: (url: string) => void,
  target: Pick<Document, 'addEventListener' | 'removeEventListener'> = document,
): () => void {
  const handler = (e: Event) => handleLocalLinkClick(e as MouseEvent, openLocalLink)

  target.addEventListener('click', handler, true)
  target.addEventListener('auxclick', handler)

  return () => {
    target.removeEventListener('click', handler, true)
    target.removeEventListener('auxclick', handler)
  }
}
