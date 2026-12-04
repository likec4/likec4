import type { HostOptions } from '../../markdown-protocol.ts'
// @vitest-environment jsdom
import morphdom from 'morphdom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createRuntimeStarter, showStartupError } from './bootstrap.ts'
import { HostManager, isReady, markReady, unmarkReady } from './hosts.ts'

function morphContent(doc: Document, container: Element, nextHtml: string): void {
  const incoming = doc.createElement('div')
  incoming.innerHTML = nextHtml
  morphdom(container, incoming, {
    childrenOnly: true,
    onBeforeElUpdated(fromEl, toEl) {
      // Simulate VS Code markdown preview domEval keeping host shadow roots
      if (fromEl.tagName === 'SCRIPT' && toEl.tagName === 'SCRIPT') {
        fromEl.textContent = toEl.textContent
        return false
      }
      return true
    },
  })
}

const DEFAULT_OPTS: HostOptions = {
  project: 'shop',
  viewId: 'index',
  model: 'likec4-model-shop-123456',
  browser: true,
  variant: 'diagram',
  scheme: 'auto',
  maxHeight: 500,
  panZoom: false,
}

function renderHostHtml(id: string, hash: string, state = 'ok', extra: Record<string, unknown> = {}): string {
  const optsAttr = JSON.stringify(DEFAULT_OPTS).replace(/"/g, '&quot;')
  return `<div class="likec4-view" id="${id}" data-likec4-opts="${optsAttr}"><script type="application/json">${
    JSON.stringify({ hash, state, ...extra })
  }</script></div>`
}

describe('HostManager', () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="content"></div>'
  })

  it('mounts once, skips identical morphs, updates in-place on model change, and unmounts on removal', () => {
    const doc = document
    const content = doc.getElementById('content')!

    const mountCount = vi.fn<(container: Element) => void>()
    const renderCount = vi.fn<(node: unknown) => void>()
    const unmountCount = vi.fn<() => void>()
    let modelHash = 'm1'

    const manager = new HostManager(doc, {
      createRoot(container) {
        mountCount(container)
        return {
          render: (node) => renderCount(node),
          unmount: () => unmountCount(),
        }
      },
      model: () => ({ hash: modelHash }),
      view: (input) => `${input.hostId}:${input.data.hash}:${input.model?.hash}`,
    })

    content.innerHTML = `<p>Intro</p>${renderHostHtml('likec4-shop-index-1', 'h1')}`
    manager.scan()

    const host = doc.getElementById('likec4-shop-index-1')!
    expect(mountCount).toHaveBeenCalledTimes(1)
    expect(renderCount).toHaveBeenCalledTimes(1)
    expect(isReady(host)).toBe(false)
    markReady(host)
    expect(isReady(host)).toBe(true)

    // Unrelated markdown edit: morphdom updates paragraph only
    morphContent(doc, content, `<p>Intro edited</p>${renderHostHtml('likec4-shop-index-1', 'h1')}`)
    manager.scan()
    expect(doc.getElementById('likec4-shop-index-1')).toBe(host)
    expect(mountCount).toHaveBeenCalledTimes(1)
    expect(renderCount).toHaveBeenCalledTimes(1)
    expect(isReady(host)).toBe(true)

    // LikeC4 model edit: re-renders in-place without unmounting/remounting root
    modelHash = 'm2'
    morphContent(doc, content, `<p>Intro edited</p>${renderHostHtml('likec4-shop-index-1', 'h2')}`)
    manager.scan()
    expect(doc.getElementById('likec4-shop-index-1')).toBe(host)
    expect(mountCount).toHaveBeenCalledTimes(1)
    expect(renderCount).toHaveBeenCalledTimes(2)
    expect(unmountCount).not.toHaveBeenCalled()

    unmarkReady(host)
    expect(isReady(host)).toBe(false)

    // Removing the block (or disabling setting) unmounts cleanly
    morphContent(doc, content, '<p>Intro edited</p>')
    manager.scan()
    expect(unmountCount).toHaveBeenCalledTimes(1)
    expect(manager.entries.size).toBe(0)
  })

  it('defers off-screen hosts until shouldMount permits mounting and keeps static slot ready', () => {
    const doc = document
    const content = doc.getElementById('content')!
    content.innerHTML = `${renderHostHtml('h-visible', 'v1')}${renderHostHtml('h-far', 'v2')}`
    const hVisible = doc.getElementById('h-visible')!
    const hFar = doc.getElementById('h-far')!
    let mountFar = false

    const manager = new HostManager(doc, {
      createRoot: () => ({ render: vi.fn<() => void>(), unmount: vi.fn<() => void>() }),
      shouldMount: (host) => host.id === 'h-visible' || mountFar,
      model: () => ({ hash: 'm1' }),
      view: (input) => input.hostId,
    })

    manager.scan()
    expect(manager.entries.has(hVisible)).toBe(true)
    expect(manager.entries.has(hFar)).toBe(false)
    expect(manager.deferred.has(hFar)).toBe(true)
    expect(hVisible.shadowRoot?.querySelector('slot')).not.toBeNull()

    mountFar = true
    manager.scan()
    expect(manager.entries.has(hFar)).toBe(true)
    expect(manager.deferred.size).toBe(0)
  })

  it('re-renders mounted stale hosts when only the error message changes', () => {
    const doc = document
    const content = doc.getElementById('content')!
    const renderedMessages: Array<string | undefined> = []

    const manager = new HostManager(doc, {
      createRoot: () => ({ render: (node) => renderedMessages.push(node as string | undefined), unmount: () => {} }),
      model: () => ({ hash: 'm1' }),
      view: (input) => input.data.message,
    })

    content.innerHTML = renderHostHtml('likec4-shop-index-1', 'h-stale', 'stale', {
      staleKind: 'last-valid',
      message: 'model.c4:3: syntax error',
    })
    manager.scan()
    expect(renderedMessages).toEqual(['model.c4:3: syntax error'])

    // Same model hash, same staleKind, and even identical payload hash — changing message must re-render
    morphContent(
      doc,
      content,
      renderHostHtml('likec4-shop-index-1', 'h-stale', 'stale', {
        staleKind: 'last-valid',
        message: 'LikeC4 language server is not ready.',
      }),
    )
    manager.scan()
    expect(renderedMessages).toEqual(['model.c4:3: syntax error', 'LikeC4 language server is not ready.'])
  })
})

describe('showStartupError', () => {
  it('replaces loading notice, preserves stale warnings, skips error hosts, and avoids duplicates', () => {
    document.body.innerHTML = [
      `<div class="likec4-view" id="h-loading"><script type="application/json">${
        JSON.stringify({ hash: 'loading', state: 'loading', message: 'Loading LikeC4 model…' })
      }</script><div class="likec4-notice likec4-notice-info" role="status">Loading LikeC4 model…</div></div>`,
      `<div class="likec4-view" id="h-stale"><script type="application/json">${
        JSON.stringify({ hash: 'stale', state: 'stale', staleKind: 'last-valid', message: 'syntax error' })
      }</script><div class="likec4-notice likec4-notice-warning">Showing the last valid version. syntax error</div><svg class="likec4-static"></svg></div>`,
      `<div class="likec4-view" id="h-error"><script type="application/json">${
        JSON.stringify({ hash: 'err', state: 'error', message: 'View "x" not found' })
      }</script><div class="likec4-notice likec4-notice-error" role="alert">View "x" not found</div></div>`,
      `<div class="likec4-view" id="h-ready" data-likec4-ready="true"><script type="application/json">${
        JSON.stringify({ hash: 'ok', state: 'ok' })
      }</script></div>`,
      `<div class="likec4-view" id="h-shadow-ready"><script type="application/json">${
        JSON.stringify({ hash: 'ok', state: 'ok' })
      }</script></div>`,
    ].join('')

    const hShadowReady = document.getElementById('h-shadow-ready')!
    const shadow = hShadowReady.attachShadow({ mode: 'open' })
    shadow.innerHTML = '<div class="likec4-root"></div>'
    markReady(hShadowReady)

    showStartupError(document, 'Failed to load interactive LikeC4 preview.')
    showStartupError(document, 'Failed to load interactive LikeC4 preview.')

    const hLoading = document.getElementById('h-loading')!
    expect(hLoading.querySelector('.likec4-notice')?.textContent).toBe('Failed to load interactive LikeC4 preview.')
    expect(hLoading.querySelectorAll('.likec4-notice').length).toBe(1)

    const hStale = document.getElementById('h-stale')!
    const staleNotices = [...hStale.querySelectorAll('.likec4-notice')].map((n) => n.textContent)
    expect(staleNotices).toEqual([
      'Failed to load interactive LikeC4 preview.',
      'Showing the last valid version. syntax error',
    ])
    expect(hStale.querySelector('svg.likec4-static')).not.toBeNull()

    const hError = document.getElementById('h-error')!
    expect(hError.querySelectorAll('.likec4-notice').length).toBe(1)
    expect(hError.querySelector('.likec4-notice')?.textContent).toBe('View "x" not found')

    const hReady = document.getElementById('h-ready')!
    expect(hReady.querySelector('.likec4-notice')).toBeNull()
    expect(hShadowReady.querySelector('.likec4-notice')).toBeNull()
  })

  it('preserves startup error across unrelated morphdom edits without restarting, and recovers if hosts reappear', async () => {
    vi.useFakeTimers()
    try {
      const content = document.body
      const loadingHost = (text: string) =>
        `<p>${text}</p><div class="likec4-view" id="h-loading"><script type="application/json">${
          JSON.stringify({ hash: 'loading', state: 'loading', message: 'Loading LikeC4 model…' })
        }</script><div class="likec4-notice likec4-notice-info" role="status">Loading LikeC4 model…</div></div>`

      content.innerHTML = loadingHost('v1')
      let fail = true
      const loadAndStart = vi.fn<() => Promise<void>>(async () => {
        if (fail) {
          throw new Error('startup boom')
        }
      })

      const starter = createRuntimeStarter({
        doc: document,
        win: window,
        retryDelaysMs: [500, 1500],
        loadAndStart,
        onStarted: () => {},
        onExhausted: () => showStartupError(document, 'Failed to load interactive LikeC4 preview.'),
      })

      starter.start()
      await vi.runAllTimersAsync()
      expect(loadAndStart).toHaveBeenCalledTimes(3)
      expect(document.querySelector('#h-loading .likec4-notice')?.textContent).toBe(
        'Failed to load interactive LikeC4 preview.',
      )

      // Simulate morphdom resetting host light DOM on unrelated plain text edit + updateContent
      morphContent(document, content, loadingHost('v2'))
      window.dispatchEvent(new CustomEvent('vscode.markdown.updateContent'))
      await vi.advanceTimersByTimeAsync(500)
      expect(loadAndStart).toHaveBeenCalledTimes(3)
      expect(document.querySelector('#h-loading .likec4-notice')?.textContent).toBe(
        'Failed to load interactive LikeC4 preview.',
      )

      // Removing all blocks then re-adding starts a fresh recovery attempt
      fail = false
      morphContent(document, content, '<p>plain only</p>')
      window.dispatchEvent(new CustomEvent('vscode.markdown.updateContent'))
      morphContent(document, content, loadingHost('v3'))
      window.dispatchEvent(new CustomEvent('vscode.markdown.updateContent'))
      await Promise.resolve()
      await Promise.resolve()
      expect(loadAndStart).toHaveBeenCalledTimes(4)
      expect(starter.isStarted()).toBe(true)
    } finally {
      vi.useRealTimers()
    }
  })
})
