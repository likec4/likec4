import type { LayoutedView } from '@likec4/core/types'
import type { LikeC4ViewProps } from '@likec4/diagram'
import type { ReactElement } from 'react'
import { Builder } from '@likec4/core/builder'
import { renderToStaticMarkup } from 'react-dom/server'
import { mapValues } from 'remeda'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

interface MockRoot {
  renders: string[]
  unmount: ReturnType<typeof vi.fn<() => void>>
}

interface TestHost {
  dataset: Record<string, string | undefined>
  isConnected: boolean
  shadowRoot: ShadowRoot | null
  matches: (sel: string) => boolean
  attachShadow: ReturnType<typeof vi.fn<(init: ShadowRootInit) => ShadowRoot>>
}

const roots: MockRoot[] = []

vi.mock('react-dom/client', () => ({
  createRoot: vi.fn<() => { render: (el: ReactElement) => void; unmount: () => void }>(() => {
    const root: MockRoot = { renders: [], unmount: vi.fn<() => void>() }
    roots.push(root)
    return { render: el => void root.renders.push(renderToStaticMarkup(el)), unmount: root.unmount }
  }),
}))

vi.mock('@likec4/diagram', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@likec4/diagram')>()
  return {
    ...actual,
    LikeC4View: (props: LikeC4ViewProps) => {
      const model = actual.useLikeC4Model()
      return (
        <div
          data-likec4-view={props.viewId}
          data-model-stage={model.$data._stage}
          data-variant={props.dynamicViewVariant ?? ''}
          data-scheme={props.colorScheme ?? ''}
          data-browser={typeof props.browser === 'boolean' ? String(props.browser) : ''}
          data-inject-font={String(props.injectFontCss)}
          data-keep-aspect={String(props.keepAspectRatio)}
        />
      )
    },
  }
})

const computed = Builder.specification({ elements: ['service'] })
  .model(({ service }, _) => _(service('api'), service('db')))
  .views(({ view, dynamicView, $include, $step }, _) =>
    _(
      view('_index').with($include('*')),
      view('overview').with($include('*')),
      dynamicView('seqDsl').with($step('api -> db')),
      dynamicView('diagDsl').with($step('api -> db')),
    )
  )
  .toLikeC4Model().$data

function layoutedModelJson(extra?: Record<string, unknown>): string {
  const bounds = { x: 0, y: 0, width: 400, height: 220 }
  const views = mapValues(computed.views, (v, id): LayoutedView =>
    v._type === 'dynamic'
      ? {
        ...v,
        _stage: 'layouted',
        nodes: [],
        edges: [],
        bounds,
        variant: id === 'seqDsl' ? 'sequence' : 'diagram',
        sequenceLayout: {
          actors: [],
          compounds: [],
          subflows: [],
          steps: [],
          bounds: { x: 0, y: 0, width: 520, height: 300 },
        },
      }
      : { ...v, _stage: 'layouted', nodes: [], edges: [], bounds })
  return JSON.stringify({ ...computed, _stage: 'layouted' as const, views, ...extra })
}

function createHost(dataset: Record<string, string | undefined>): TestHost {
  const host: TestHost = {
    dataset,
    isConnected: true,
    shadowRoot: null,
    matches: sel => sel === 'div.likec4-view[data-model]' && typeof host.dataset['model'] === 'string',
    attachShadow: vi.fn<(init: ShadowRootInit) => ShadowRoot>(
      init => (host.shadowRoot = { mode: init.mode } as ShadowRoot),
    ),
  }
  return host
}

function setupDom(options: {
  readyState?: DocumentReadyState
  bodyClasses?: string[]
  hosts?: TestHost[]
  models?: Record<string, string | null>
} = {}) {
  let hosts = options.hosts ?? []
  const models = new Map<string, { textContent: string }>()
  const setModels = (next: Record<string, string | null>) => {
    for (const [id, json] of Object.entries(next)) {
      if (json === null) models.delete(id)
      else models.set(id, { textContent: json })
    }
  }
  setModels(options.models ?? {})

  let bodyClasses = new Set(options.bodyClasses ?? [])
  const listeners = new Map<string, Set<() => void>>()
  const observe = vi.fn<(_: unknown, __?: MutationObserverInit) => void>()
  const disconnect = vi.fn<() => void>()
  let onThemeChange: (() => void) | undefined
  const listen = (type: string, fn: () => void) => {
    const set = listeners.get(type) ?? new Set()
    set.add(fn)
    listeners.set(type, set)
  }

  const fakeDoc = {
    readyState: options.readyState ?? 'complete',
    body: {
      matches: (sel: string) =>
        (sel.includes('.vscode-dark') && bodyClasses.has('vscode-dark'))
        || (bodyClasses.has('vscode-high-contrast') && !bodyClasses.has('vscode-high-contrast-light')),
    },
    querySelectorAll: (sel: string) => sel === 'div.likec4-view[data-model]' ? hosts.filter(h => h.matches(sel)) : [],
    getElementById: (id: string) => (models.has(id) ? { querySelector: () => models.get(id)! } : null),
    addEventListener: listen,
  }

  vi.stubGlobal('document', fakeDoc)
  vi.stubGlobal('window', { addEventListener: listen })
  vi.stubGlobal(
    'MutationObserver',
    class {
      constructor(cb: () => void) {
        onThemeChange = cb
      }
      observe = observe
      disconnect = disconnect
    },
  )

  return {
    observe,
    disconnect,
    setHosts: (next: TestHost[]) => {
      hosts = next
    },
    setModels,
    setTheme: (classes: string[]) => {
      bodyClasses = new Set(classes)
      onThemeChange?.()
    },
    emitReady: () => {
      fakeDoc.readyState = 'interactive'
      listeners.get('DOMContentLoaded')?.forEach(fn => fn())
    },
    emitUpdate: () => {
      listeners.get('vscode.markdown.updateContent')?.forEach(fn => fn())
    },
  }
}

beforeEach(() => {
  roots.length = 0
  vi.resetModules()
  vi.clearAllMocks()
})

afterEach(() => vi.unstubAllGlobals())

describe('Markdown preview runtime', () => {
  it('does not create React roots when no LikeC4 diagram hosts exist', async () => {
    const dom = setupDom()
    await import('./index')
    expect(roots).toHaveLength(0)
    expect(dom.observe).not.toHaveBeenCalled()
    expect(dom.disconnect).toHaveBeenCalledOnce()
    dom.emitUpdate()
    expect(roots).toHaveLength(0)
  })

  it('mounts a diagram inside an open shadow root with expected props and bounds', async () => {
    const host = createHost({ model: 'm1', view: '_index', scheme: 'light', variant: 'sequence', browser: 'false' })
    setupDom({ hosts: [host], models: { m1: layoutedModelJson() } })
    await import('./index')

    expect(host.attachShadow).toHaveBeenCalledWith({ mode: 'open' })
    expect(roots).toHaveLength(1)
    const html = roots[0]!.renders[0]!
    expect(html).toContain('width:min(100%, 432px)')
    expect(html).toContain('aspect-ratio:432 / 252')
    expect(html).toContain('data-likec4-view="_index"')
    expect(html).toContain('data-model-stage="layouted"')
    expect(html).toContain('data-variant="sequence"')
    expect(html).toContain('data-scheme="light"')
    expect(html).toContain('data-browser="false"')
    expect(html).toContain('data-inject-font="false"')
    expect(html).toContain('data-keep-aspect="false"')
  })

  it('reuses the existing root when unchanged and updates in place on view or model changes', async () => {
    const host = createHost({ model: 'm1', view: '_index', scheme: 'light', variant: 'diagram', browser: 'true' })
    const dom = setupDom({ hosts: [host], models: { m1: layoutedModelJson() } })
    await import('./index')
    expect(roots[0]!.renders).toHaveLength(1)

    dom.emitUpdate()
    expect(roots[0]!.renders).toHaveLength(1)

    host.dataset['view'] = 'overview'
    dom.emitUpdate()
    expect(roots[0]!.renders[1]).toContain('data-likec4-view="overview"')

    dom.setModels({ m1: layoutedModelJson({ rev: 2 }) })
    dom.emitUpdate()
    expect(roots).toHaveLength(1)
    expect(roots[0]!.renders).toHaveLength(3)
  })

  it('unmounts roots when hosts disconnect or stop matching', async () => {
    const first = createHost({ model: 'm1', view: '_index', scheme: 'light' })
    const second = createHost({ model: 'm1', view: '_index', scheme: 'dark' })
    const dom = setupDom({ hosts: [first, second], models: { m1: layoutedModelJson() } })
    await import('./index')

    first.isConnected = false
    second.dataset['model'] = undefined
    dom.setHosts([])
    dom.emitUpdate()
    expect(roots[0]!.unmount).toHaveBeenCalledOnce()
    expect(roots[1]!.unmount).toHaveBeenCalledOnce()
  })

  it('renders alert fallback when model script, JSON, or view is invalid without affecting valid hosts', async () => {
    setupDom({
      hosts: [
        createHost({ model: 'missing-id', view: '_index', scheme: 'light' }),
        createHost({ model: 'broken-id', view: '_index', scheme: 'light' }),
        createHost({ model: 'valid-id', view: 'absent', scheme: 'light' }),
        createHost({ model: 'valid-id', view: '_index', scheme: 'light' }),
      ],
      models: { 'broken-id': '{not-json', 'valid-id': layoutedModelJson() },
    })
    await import('./index')
    expect(roots).toHaveLength(4)
    for (const root of roots.slice(0, 3)) expect(root.renders[0]).toContain('role="alert"')
    expect(roots[3]!.renders[0]).toContain('data-likec4-view="_index"')
  })

  it('follows editor color scheme for auto hosts and keeps explicit schemes fixed', async () => {
    const autoHost = createHost({ model: 'likec4-model-shop', view: '_index', scheme: 'auto' })
    const explicitHost = createHost({ model: 'likec4-model-shop', view: '_index', scheme: 'light' })
    const dom = setupDom({
      bodyClasses: ['vscode-light'],
      hosts: [autoHost, explicitHost],
      models: { 'likec4-model-shop': layoutedModelJson() },
    })
    await import('./index')
    expect(dom.observe).toHaveBeenCalledWith(expect.anything(), { attributeFilter: ['class'] })
    expect(roots[0]!.renders[0]).toContain('data-scheme="light"')
    expect(roots[1]!.renders[0]).toContain('data-scheme="light"')

    dom.setTheme(['vscode-dark'])
    expect(roots[0]!.renders[1]).toContain('data-scheme="dark"')
    expect(roots[1]!.renders).toHaveLength(1)

    autoHost.isConnected = false
    dom.setHosts([explicitHost])
    dom.emitUpdate()
    expect(dom.disconnect).toHaveBeenCalled()
  })

  it('waits for DOMContentLoaded when document is still loading', async () => {
    const dom = setupDom({
      readyState: 'loading',
      hosts: [createHost({ model: 'likec4-model-shop', view: '_index', scheme: 'dark' })],
      models: { 'likec4-model-shop': layoutedModelJson() },
    })
    await import('./index')
    expect(roots).toHaveLength(0)
    dom.emitReady()
    expect(roots[0]!.renders[0]).toContain('data-scheme="dark"')
  })

  it.each([
    { view: 'seqDsl', variant: undefined, expectedVariant: 'sequence', expectedRatio: '552 / 332' },
    { view: 'seqDsl', variant: 'diagram', expectedVariant: 'diagram', expectedRatio: '432 / 252' },
    { view: 'diagDsl', variant: 'sequence', expectedVariant: 'sequence', expectedRatio: '552 / 332' },
    { view: '_index', variant: undefined, expectedVariant: '', expectedRatio: '432 / 252' },
  ])(
    'resolves dynamic variant for $view (override=$variant -> $expectedVariant)',
    async ({ view, variant, expectedVariant, expectedRatio }) => {
      setupDom({
        hosts: [createHost({ model: 'm1', view, scheme: 'light', ...(variant ? { variant } : {}) })],
        models: { m1: layoutedModelJson() },
      })
      await import('./index')
      expect(roots[0]!.renders[0]).toContain(`data-variant="${expectedVariant}"`)
      expect(roots[0]!.renders[0]).toContain(`aspect-ratio:${expectedRatio}`)
    },
  )
})
