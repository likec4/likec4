import type { DynamicViewDisplayVariant, LayoutedLikeC4ModelData } from '@likec4/core/types'
import type { Root } from 'react-dom/client'
import { LikeC4Model } from '@likec4/core/model'
import { LikeC4ModelProvider, LikeC4View, pickViewBounds } from '@likec4/diagram'
import { createRoot } from 'react-dom/client'

type Mounted = { root: Root; model?: LikeC4Model.Layouted; key?: string }
const roots = new Map<HTMLElement, Mounted>()
const models = new WeakMap<Element, { json: string; model: LikeC4Model.Layouted }>()

function readModel(id: string) {
  const script = document.getElementById(id)?.querySelector(':scope > script[type="application/json"]')
  if (!script?.textContent) throw new Error('Missing LikeC4 model')
  const json = script.textContent
  const cached = models.get(script)
  if (cached?.json === json) return cached.model
  const data: LayoutedLikeC4ModelData = JSON.parse(json)
  const model = LikeC4Model.create(data)
  models.set(script, { json, model })
  return model
}

function diagram(
  model: LikeC4Model.Layouted,
  view: string,
  theme: 'light' | 'dark',
  { variant, browser }: DOMStringMap,
) {
  const target = model.findView(view)
  if (!target?.isLayouted()) throw new Error('Unknown LikeC4 view')
  const explicitVariant: DynamicViewDisplayVariant | undefined = variant === 'sequence' || variant === 'diagram'
    ? variant
    : undefined
  const mode = explicitVariant ?? target.mode ?? undefined
  const bounds = pickViewBounds(target.$layouted, mode)
  const width = Math.ceil(bounds.width + 32)
  const height = Math.ceil(bounds.height + 32)
  return (
    <div
      style={{
        width: `min(100%, ${width}px)`,
        aspectRatio: `${width} / ${height}`,
        minHeight: 160,
        maxHeight: 500,
        margin: '0 auto',
      }}>
      <LikeC4ModelProvider likec4model={model}>
        <LikeC4View
          viewId={target.id}
          dynamicViewVariant={mode}
          colorScheme={theme}
          browser={browser !== 'false'}
          injectFontCss={false}
          keepAspectRatio={false}
          reactFlowProps={{ zoomOnScroll: false, panOnScroll: false, preventScrolling: false }}
        />
      </LikeC4ModelProvider>
    </div>
  )
}

const themeChanges = new MutationObserver(renderDiagrams)

// Keep React's DOM outside the markup VS Code reconciles when Markdown is edited.
function renderDiagrams() {
  for (const [host, { root }] of roots) {
    if (!host.isConnected || !host.matches('div.likec4-view[data-model]')) {
      root.unmount()
      roots.delete(host)
    }
  }
  const dark = document.body.matches('.vscode-dark, .vscode-high-contrast:not(.vscode-high-contrast-light)')
  let followTheme = false
  for (const host of document.querySelectorAll<HTMLElement>('div.likec4-view[data-model]')) {
    const { model: id, view, scheme, variant, browser } = host.dataset
    const previous = roots.get(host)
    const root = previous?.root ?? createRoot(host.shadowRoot ?? host.attachShadow({ mode: 'open' }))
    try {
      if (!id || !view) throw new Error('Missing LikeC4 view')
      const model = readModel(id)
      followTheme ||= scheme === 'auto'
      const theme = scheme === 'dark' || scheme === 'light' ? scheme : dark ? 'dark' : 'light'
      const key = [view, variant, browser, theme].join(':')
      if (previous?.model === model && previous.key === key) continue
      root.render(diagram(model, view, theme, host.dataset))
      roots.set(host, { root, model, key })
    } catch (error) {
      root.render(<div role="alert">{String(error)}</div>)
      roots.set(host, { root })
    }
  }
  if (followTheme) {
    themeChanges.observe(document.body, { attributeFilter: ['class'] })
  } else {
    themeChanges.disconnect()
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', renderDiagrams, { once: true })
} else {
  renderDiagrams()
}
window.addEventListener('vscode.markdown.updateContent', renderDiagrams)
