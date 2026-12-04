import type { CustomColorDefinitions } from '@likec4/core/styles'
import type MarkdownIt from 'markdown-it'
import type { ColorScheme } from './fence.ts'
import type { HostData, HostOptions, ProjectSnapshot } from './types.ts'
import { defineService, useDisposable, watch } from 'reactive-vscode'
import { config } from '../config.ts'
import { useExtensionLogger } from '../useExtensionLogger.ts'
import { escapeHtml } from './html.ts'
import { likec4MarkdownIt } from './markdownItPlugin.ts'
import { useMarkdownModelCache } from './MarkdownModelCache.ts'
import { type StaticViewLike, bindStaticSvgHostId, renderStaticSvg } from './staticSvg.ts'

const MAX_SVG_CACHE_SIZE = 500
const DEFAULT_MAX_MODEL_BYTES = 2_097_152
const DEFAULT_MAX_HEIGHT = 600

export const useMarkdownPreview = defineService(() => {
  const { logger } = useExtensionLogger('markdown')
  const cache = useMarkdownModelCache()
  const svgCache = new Map<string, string>()

  useDisposable({
    dispose() {
      svgCache.clear()
    },
  })

  const isEnabled = () => config.markdownPreview.enabled === true

  watch(
    () => config.markdownPreview.enabled,
    (raw) => {
      const enabled = raw === true
      logger.info`markdown preview ${enabled ? 'enabled' : 'disabled'}`
      cache.setEnabled(enabled)
    },
  )

  watch(
    [
      () => config.markdownPreview.colorScheme,
      () => config.markdownPreview.maxHeight,
      () => config.markdownPreview.maxModelBytes,
      () => config.markdownPreview.panZoom,
    ],
    () => {
      if (isEnabled()) {
        cache.refreshAllPreviews('likec4.markdownPreview configuration changed')
      }
    },
  )

  function maxModelBytes(): number {
    const raw = Number(config.markdownPreview.maxModelBytes)
    return Number.isFinite(raw) && raw >= 65536 ? Math.floor(raw) : DEFAULT_MAX_MODEL_BYTES
  }

  function maxHeight(): number {
    const raw = Number(config.markdownPreview.maxHeight)
    return Number.isFinite(raw) && raw >= 100 ? Math.floor(raw) : DEFAULT_MAX_HEIGHT
  }

  function colorScheme(): ColorScheme {
    const raw = config.markdownPreview.colorScheme
    if (raw === 'light' || raw === 'dark' || raw === 'auto') {
      return raw
    }
    return 'auto'
  }

  function staticSnapshot(
    snap: ProjectSnapshot,
    viewId: string,
    opts: HostOptions,
    hostId: string,
  ): string {
    const views = snap.data?.views as Record<string, StaticViewLike | undefined> | undefined
    const view = views?.[viewId]
    if (!view) {
      return ''
    }
    const spec = snap.data?.specification as { customColors?: CustomColorDefinitions } | undefined
    const colorsKey = spec?.customColors ? JSON.stringify(spec.customColors) : ''
    const key = `${view.hash ?? snap.hash}|${viewId}|${opts.variant}|${opts.maxHeight}|${colorsKey}`
    let svg = svgCache.get(key)
    if (svg === undefined) {
      try {
        svg = renderStaticSvg(view, opts.variant, opts.maxHeight, spec?.customColors)
      } catch {
        svg = ''
      }
      if (svgCache.size >= MAX_SVG_CACHE_SIZE) {
        const oldest = svgCache.keys().next().value
        if (oldest !== undefined) {
          svgCache.delete(oldest)
        }
      }
      svgCache.set(key, svg)
    }
    return bindStaticSvgHostId(svg, hostId)
  }

  function renderHostBody(
    snap: ProjectSnapshot,
    viewId: string,
    opts: HostOptions,
    hostId: string,
    data: HostData,
  ): string {
    const staleLead = data.staleKind === 'partial'
      ? 'Showing a partial diagram due to LikeC4 errors.'
      : 'Showing the last valid version.'
    const staleNotice = data.state === 'stale'
      ? `<div class="likec4-notice likec4-notice-warning">${staleLead} ${escapeHtml(data.message ?? '')}</div>`
      : ''
    const trimmedNotice = data.trimmed && opts.browser
      ? '<div class="likec4-notice likec4-notice-info">The LikeC4 model is too large to embed completely; navigation is disabled.</div>'
      : ''
    return staleNotice + trimmedNotice + staticSnapshot(snap, viewId, opts, hostId)
  }

  function extendMarkdownIt(md: MarkdownIt): MarkdownIt {
    logger.info`markdown preview plugin activated (enabled=${isEnabled()})`
    return likec4MarkdownIt(md, {
      enabled: isEnabled,
      maxModelBytes,
      maxHeight,
      colorScheme,
      panZoom: () => Boolean(config.markdownPreview.panZoom),
      resolve: (docDir, explicit) => cache.resolve(docDir, explicit),
      snapshot: (project) => cache.getSnapshot(project),
      recordReferences: (docKey, projects) => cache.recordReferences(docKey, projects),
      clearDocument: (docKey) => cache.clearDocument(docKey),
      markPendingDiscovery: (docKey) => cache.markPendingDiscovery(docKey),
      beginRender: (docKey) => cache.beginRender(docKey),
      endRender: (docKey) => cache.endRender(docKey),
      renderHostBody,
      onRendered: (docKey, blocks, ms) => {
        logger.info`rendered ${blocks} likec4-view block(s) in ${ms.toFixed(1)}ms (${docKey ?? 'untitled'})`
      },
      onError: (error, docKey) => {
        logger.warn('Failed to render likec4-view block in markdown preview', { docKey, error })
      },
    })
  }

  return {
    extendMarkdownIt,
    setWorkspaceHasSources: cache.setWorkspaceHasSources,
  }
})
