import type { LayoutedLikeC4ModelData, ViewId } from '@likec4/core/types'
import type { HostData, HostOptions, ModelData } from '../../markdown-protocol.ts'
import { LikeC4Model } from '@likec4/core/model'
import { LikeC4ModelProvider, LikeC4View, pickViewBounds } from '@likec4/diagram'
import { type CSSProperties, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { HostManager, markReady, readJson, unmarkReady } from './hosts.ts'
import {
  type SavedViewport,
  clearOtherDocuments,
  documentKey,
  isViewportUsable,
  loadViewport,
  makeViewportSaver,
  positionSnapshots,
  previewDiagnostics,
} from './viewport.ts'

type Scheme = 'light' | 'dark'

interface ModelEntry {
  readonly hash: string
  readonly model: LikeC4Model.Layouted
  readonly trimmed: boolean
}

interface InitializedDiagramContext {
  readonly diagram: { send: (event: unknown) => void }
  readonly xyflow: { getViewport: () => { x: number; y: number; zoom: number } }
}

const models = new Map<string, ModelEntry>()
const diag = previewDiagnostics()
diag.marks['appInit'] ??= Math.round(performance.now())

function vscodeScheme(): Scheme {
  const classes = document.body.classList
  if (
    classes.contains('vscode-dark')
    || (classes.contains('vscode-high-contrast') && !classes.contains('vscode-high-contrast-light'))
  ) {
    return 'dark'
  }
  return 'light'
}

function modelFor(id: string): ModelEntry | null {
  const el = document.getElementById(id)?.querySelector(':scope > script[type="application/json"]') ?? null
  if (!el) {
    return null
  }
  const cached = models.get(id)
  const head = el.textContent?.slice(0, 200) ?? ''
  if (cached && head.includes(JSON.stringify(cached.hash))) {
    return cached
  }
  const data = readJson<ModelData>(el)
  if (!data?.model) {
    return null
  }
  try {
    const entry: ModelEntry = {
      hash: data.hash,
      model: LikeC4Model.create(data.model as LayoutedLikeC4ModelData),
      trimmed: data.trimmed,
    }
    models.set(id, entry)
    return entry
  } catch (err) {
    console.error('[likec4] invalid markdown preview model data', err)
    return null
  }
}

const REACT_FLOW_PROPS = {
  zoomOnScroll: false,
  panOnScroll: false,
  preventScrolling: false,
} as const

const PAD = 16
const MIN_HEIGHT = 160

const noticeBoxStyle: CSSProperties = {
  fontFamily: 'var(--vscode-font-family, sans-serif)',
  fontSize: '13px',
  padding: '8px 12px',
  borderRadius: '4px',
  margin: '0 0 6px 0',
}

function Notice({ kind, children }: { kind: 'error' | 'warning' | 'info'; children: ReactNode }) {
  const color = kind === 'error'
    ? 'var(--vscode-editorError-foreground, #f14c4c)'
    : kind === 'warning'
    ? 'var(--vscode-editorWarning-foreground, #cca700)'
    : 'var(--vscode-descriptionForeground, #888)'
  return (
    <div
      role={kind === 'error' ? 'alert' : 'status'}
      data-likec4-notice={kind}
      style={{
        ...noticeBoxStyle,
        borderLeft: `3px solid ${color}`,
        background: 'var(--vscode-textBlockQuote-background, rgba(127, 127, 127, 0.1))',
        color: 'var(--vscode-foreground, inherit)',
      }}
    >
      {children}
    </div>
  )
}

function readViewportTransform(host: Element): { x: number; y: number; zoom: number } | null {
  const innerShadow = [...(host.shadowRoot?.querySelectorAll('*') ?? [])].find((el) => el.shadowRoot)?.shadowRoot
  const el = innerShadow?.querySelector<HTMLElement>('.react-flow__viewport')
  const match = el?.style.transform.match(/translate\(([-\d.e]+)px,\s*([-\d.e]+)px\)\s*scale\(([-\d.e]+)\)/)
  return match ? { x: Number(match[1]), y: Number(match[2]), zoom: Number(match[3]) } : null
}

interface HostProps {
  readonly hostId: string
  readonly host: Element
  readonly opts: HostOptions
  readonly data: HostData
  readonly model: ModelEntry | null
  readonly scheme: Scheme
  readonly docKey: string
}

function Diagram({ hostId, host, opts, data, model, scheme, docKey }: HostProps & { readonly model: ModelEntry }) {
  const [saved] = useState<SavedViewport | null>(() => (opts.panZoom ? loadViewport(docKey, hostId) : null))
  const cleanupSaverRef = useRef<(() => void) | null>(null)
  const rafIdRef = useRef<number | null>(null)
  const unmountedRef = useRef(false)

  useLayoutEffect(() => {
    if (host.querySelector(':scope > svg.likec4-static')) {
      unmarkReady(host)
    } else {
      markReady(host)
    }
  }, [host])

  useEffect(() => {
    unmountedRef.current = false
    return () => {
      unmountedRef.current = true
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current)
        rafIdRef.current = null
      }
      cleanupSaverRef.current?.()
    }
  }, [])

  const browser = opts.browser && !data.trimmed
  const view = model.model.findView(opts.viewId as ViewId)
  const bounds = view?.isLayouted() ? pickViewBounds(view.$layouted, opts.variant) : null
  const size: CSSProperties = bounds
    ? {
      width: `min(100%, ${Math.ceil(bounds.width + 2 * PAD)}px)`,
      aspectRatio: `${Math.ceil(bounds.width + 2 * PAD)} / ${Math.ceil(bounds.height + 2 * PAD)}`,
      maxHeight: `${opts.maxHeight}px`,
      minHeight: `${Math.min(MIN_HEIGHT, opts.maxHeight)}px`,
      margin: '0 auto',
    }
    : { height: `${opts.maxHeight}px` }

  const onInitialized = ({ diagram, xyflow }: InitializedDiagramContext) => {
    cleanupSaverRef.current?.()
    if (rafIdRef.current !== null) {
      cancelAnimationFrame(rafIdRef.current)
      rafIdRef.current = null
    }
    const frame = host.shadowRoot?.querySelector('[data-likec4-frame]')?.getBoundingClientRect()
    if (
      saved
      && frame
      && view?.isLayouted()
      && isViewportUsable({ ...saved, w: frame.width, h: frame.height }, pickViewBounds(view.$layouted, opts.variant))
    ) {
      const viewport = { x: saved.x, y: saved.y, zoom: saved.zoom }
      let tries = 0
      const apply = () => {
        if (unmountedRef.current || !host.isConnected) {
          rafIdRef.current = null
          return
        }
        diagram.send({ type: 'xyflow.setViewport', viewport, duration: 0 })
        diagram.send({ type: 'xyflow.viewportMoved', viewport, manually: true })
        const current = readViewportTransform(host)
        const settled = Boolean(current)
          && Math.abs(current!.x - Math.round(viewport.x)) < 1.5
          && Math.abs(current!.y - Math.round(viewport.y)) < 1.5
          && Math.abs(current!.zoom - viewport.zoom) < 1e-3
        if (!settled && ++tries < 20) {
          rafIdRef.current = requestAnimationFrame(apply)
        } else {
          rafIdRef.current = null
          markReady(host)
        }
      }
      apply()
    } else {
      markReady(host)
    }
    if (opts.panZoom) {
      cleanupSaverRef.current = makeViewportSaver(
        host,
        docKey,
        hostId,
        () => readViewportTransform(host) ?? xyflow.getViewport(),
      )
    }
  }

  const extraViewProps = {
    onInitialized,
  } as Record<string, unknown>

  return (
    <div>
      {data.state === 'stale' && (
        <Notice kind="warning">
          {data.staleKind === 'partial'
            ? 'Showing a partial diagram due to LikeC4 errors.'
            : 'Showing the last valid version.'} {data.message}
        </Notice>
      )}
      {data.trimmed && opts.browser && (
        <Notice kind="info">The LikeC4 model is too large to embed completely; navigation is disabled.</Notice>
      )}
      <div style={size} data-likec4-frame>
        <LikeC4ModelProvider likec4model={model.model}>
          <LikeC4View
            injectFontCss={false}
            keepAspectRatio={false}
            viewId={opts.viewId as ViewId}
            colorScheme={scheme}
            browser={browser}
            pannable={opts.panZoom}
            zoomable={opts.panZoom}
            dynamicViewVariant={opts.variant}
            reactFlowProps={REACT_FLOW_PROPS}
            fitView
            {...extraViewProps}
          />
        </LikeC4ModelProvider>
      </div>
    </div>
  )
}

function Ready({ host }: { host: Element }) {
  useEffect(() => {
    markReady(host)
  }, [host])
  return null
}

function ReadyNotice({
  host,
  kind,
  children,
}: {
  host: Element
  kind: 'error' | 'warning' | 'info'
  children: ReactNode
}) {
  return (
    <>
      <Ready host={host} />
      <Notice kind={kind}>{children}</Notice>
    </>
  )
}

function HostView(props: HostProps) {
  const { data, model, opts, host } = props

  useEffect(() => {
    const delay = host.querySelector(':scope > svg.likec4-static') ? 15000 : 3000
    const timer = setTimeout(() => {
      markReady(host)
    }, delay)
    return () => {
      clearTimeout(timer)
    }
  }, [host])

  if (data.state === 'loading') {
    return <ReadyNotice host={host} kind="info">{data.message ?? 'Loading LikeC4 model…'}</ReadyNotice>
  }
  if (data.state === 'error') {
    return <ReadyNotice host={host} kind="error">{data.message ?? 'LikeC4 view error'}</ReadyNotice>
  }
  if (!model) {
    return <ReadyNotice host={host} kind="error">LikeC4 model data is missing.</ReadyNotice>
  }
  if (!model.model.findView(opts.viewId as ViewId)) {
    return <ReadyNotice host={host} kind="error">View &quot;{opts.viewId}&quot; not found.</ReadyNotice>
  }
  return <Diagram {...props} model={model} />
}

let currentScheme: Scheme = 'light'
let activeDocKey = ''
let initialPass = false

const FALLBACK_OPTS: HostOptions = {
  project: '',
  viewId: '',
  model: '',
  browser: false,
  variant: 'diagram',
  scheme: 'auto',
  maxHeight: 600,
  panZoom: false,
}

function schemeOf(opts: HostOptions | null): Scheme {
  if (opts?.scheme === 'light' || opts?.scheme === 'dark') {
    return opts.scheme
  }
  return currentScheme
}

function nearViewport(host: Element): boolean {
  const rect = host.getBoundingClientRect()
  const height = window.innerHeight || 800
  return initialPass ? rect.bottom > 0 && rect.top < height : rect.bottom > -height && rect.top < 2 * height
}

let intersectionObserver: IntersectionObserver | null | undefined
let manager: HostManager<ModelEntry> | null = null

function ensureObserver(): IntersectionObserver | null {
  if (intersectionObserver !== undefined) {
    return intersectionObserver
  }
  intersectionObserver = typeof IntersectionObserver === 'undefined'
    ? null
    : new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          scan()
        }
      },
      { rootMargin: '100% 0px 100% 0px' },
    )
  return intersectionObserver
}

function ensureManager(): HostManager<ModelEntry> {
  if (manager) {
    return manager
  }
  manager = new HostManager<ModelEntry>(document, {
    createRoot: (container) => createRoot(container),
    shouldMount: (host) => {
      const observer = ensureObserver()
      if (!observer || nearViewport(host)) {
        observer?.unobserve(host)
        return true
      }
      observer.observe(host)
      return false
    },
    model: (id) => modelFor(id),
    extraKey: ({ opts }) => schemeOf(opts),
    view: ({ hostId, host, opts, data, model }) => (
      <HostView
        hostId={hostId}
        host={host}
        opts={opts ?? FALLBACK_OPTS}
        data={data}
        model={model}
        scheme={schemeOf(opts)}
        docKey={activeDocKey}
      />
    ),
  })
  return manager
}

function scan(force = false): void {
  activeDocKey = documentKey()
  ensureManager().scan(force)
  for (const id of models.keys()) {
    if (!document.getElementById(id)) {
      models.delete(id)
    }
  }
}

export function start(): void {
  diag.marks['start'] ??= Math.round(performance.now())
  currentScheme = vscodeScheme()
  clearOtherDocuments(documentKey())

  initialPass = true
  flushSync(() => {
    scan()
  })
  initialPass = false
  diag.marks['firstCommit'] ??= Math.round(performance.now())

  setTimeout(() => {
    scan()
  }, 0)

  new MutationObserver(() => {
    const next = vscodeScheme()
    if (next !== currentScheme) {
      currentScheme = next
      scan(true)
    }
  }).observe(document.body, { attributes: true, attributeFilter: ['class'] })

  window.addEventListener('vscode.markdown.updateContent', () => {
    positionSnapshots(documentKey())
    scan()
  })
}
