import type { LayoutedLikeC4ModelData, ProjectId } from '@likec4/core/types'
import type { ResolvedProject } from './resolveProject.ts'
import MarkdownIt from 'markdown-it'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { State } from 'vscode-languageclient'
import { likec4MarkdownIt } from './markdownItPlugin.ts'
import { useMarkdownModelCache } from './MarkdownModelCache.ts'

const mockState = vi.hoisted(() => {
  let stateChangeListener: ((e: { oldState: number; newState: number }) => void) | undefined
  let closeDocListener:
    | ((doc: { uri: { toString(): string; scheme: string; authority: string; path: string } }) => void)
    | undefined
  let diagnosticsListener:
    | ((
      e: { uris: Array<{ toString(): string; scheme: string; authority: string; path: string; fsPath: string }> },
    ) => void)
    | undefined
  let modelChangeListener: ((e: { projectId: ProjectId }) => void) | undefined
  let projectsChangeListener: (() => void) | undefined
  let tabGroupsListener: (() => void) | undefined
  const disposables: Array<{ dispose: () => void }> = []

  const executeCommand = vi.fn<(...args: unknown[]) => Promise<void>>(async () => {})
  const fetchProjects = vi.fn<() => Promise<Record<string, unknown>>>(async () => ({}))
  const fetchLayoutedModel = vi.fn<(projectId?: string) => Promise<{ model: LayoutedLikeC4ModelData | null }>>(
    async () => ({ model: null }),
  )

  return {
    config: {
      markdownPreview: {
        enabled: true,
        colorScheme: 'auto',
        maxHeight: 600,
        maxModelBytes: 2_097_152,
        panZoom: false,
      },
    },
    isActivated: { value: true },
    textDocuments: [] as Array<{ uri: { toString(): string; scheme: string; authority: string; path: string } }>,
    hasOpenPreviewTab: true,
    diagnostics: [] as Array<[
      { toString(): string; scheme: string; authority: string; path: string; fsPath: string },
      Array<{ severity: number; source?: string; range: { start: { line: number } }; message: string }>,
    ]>,
    executeCommand,
    fetchProjects,
    fetchLayoutedModel,
    disposables,
    get stateChangeListener() {
      return stateChangeListener
    },
    setStateChangeListener(fn: typeof stateChangeListener) {
      stateChangeListener = fn
    },
    get closeDocListener() {
      return closeDocListener
    },
    setCloseDocListener(fn: typeof closeDocListener) {
      closeDocListener = fn
    },
    get diagnosticsListener() {
      return diagnosticsListener
    },
    setDiagnosticsListener(fn: typeof diagnosticsListener) {
      diagnosticsListener = fn
    },
    get modelChangeListener() {
      return modelChangeListener
    },
    setModelChangeListener(fn: typeof modelChangeListener) {
      modelChangeListener = fn
    },
    get projectsChangeListener() {
      return projectsChangeListener
    },
    setProjectsChangeListener(fn: typeof projectsChangeListener) {
      projectsChangeListener = fn
    },
    get tabGroupsListener() {
      return tabGroupsListener
    },
    setTabGroupsListener(fn: typeof tabGroupsListener) {
      tabGroupsListener = fn
    },
    reset() {
      stateChangeListener = undefined
      closeDocListener = undefined
      diagnosticsListener = undefined
      modelChangeListener = undefined
      projectsChangeListener = undefined
      tabGroupsListener = undefined
      while (disposables.length > 0) {
        disposables.pop()?.dispose()
      }
      mockState.config.markdownPreview.enabled = true
      mockState.isActivated.value = true
      mockState.textDocuments = []
      mockState.hasOpenPreviewTab = true
      mockState.diagnostics = []
      executeCommand.mockClear()
      fetchProjects.mockClear()
      fetchLayoutedModel.mockClear()
    },
  }
})

vi.mock('vscode', () => ({
  DiagnosticSeverity: {
    Error: 0,
    Warning: 1,
    Information: 2,
    Hint: 3,
  },
  window: {
    get tabGroups() {
      return {
        all: mockState.hasOpenPreviewTab
          ? [{ tabs: [{ input: { viewType: 'markdown.preview' } }] }]
          : [],
        onDidChangeTabs: (cb: NonNullable<typeof mockState.tabGroupsListener>) => {
          mockState.setTabGroupsListener(cb)
          return { dispose: () => {} }
        },
      }
    },
  },
  workspace: {
    get textDocuments() {
      return mockState.textDocuments
    },
    onDidCloseTextDocument: (cb: NonNullable<typeof mockState.closeDocListener>) => {
      mockState.setCloseDocListener(cb)
      return { dispose: () => {} }
    },
  },
  languages: {
    getDiagnostics: () => mockState.diagnostics,
    onDidChangeDiagnostics: (cb: NonNullable<typeof mockState.diagnosticsListener>) => {
      mockState.setDiagnosticsListener(cb)
      return { dispose: () => {} }
    },
  },
  commands: {
    executeCommand: (...args: unknown[]) => mockState.executeCommand(...args),
  },
}))

vi.mock('vscode-languageclient', () => ({
  State: {
    Stopped: 1,
    Running: 2,
    Starting: 3,
    StartFailed: 4,
  },
}))

vi.mock('reactive-vscode', () => ({
  defineService: <T>(factory: () => T) => factory,
  useDisposable: (d: { dispose?: () => void }) => {
    const disposable = { dispose: () => d.dispose?.() }
    mockState.disposables.push(disposable)
    return disposable
  },
  watch: <T>(source: () => T, cb: (value: T) => void, opts?: { immediate?: boolean }) => {
    if (opts?.immediate) {
      cb(source())
    }
    return () => {}
  },
}))

vi.mock('../config.ts', () => ({
  config: mockState.config,
}))

vi.mock('../useExtensionLogger.ts', () => ({
  useExtensionLogger: () => ({
    logger: {
      debug: () => {},
      info: () => {},
      warn: () => {},
      error: () => {},
    },
  }),
}))

vi.mock('../useIsActivated.ts', () => ({
  useIsActivated: () => mockState.isActivated,
}))

vi.mock('../useRpc.ts', () => ({
  useRpc: () => ({
    client: {
      onDidChangeState: (cb: NonNullable<typeof mockState.stateChangeListener>) => {
        mockState.setStateChangeListener(cb)
        return { dispose: () => {} }
      },
    },
    fetchProjects: () => mockState.fetchProjects(),
    fetchLayoutedModel: (projectId?: string) => mockState.fetchLayoutedModel(projectId),
    onDidChangeModel: (cb: NonNullable<typeof mockState.modelChangeListener>) => {
      mockState.setModelChangeListener(cb)
      return { dispose: () => {} }
    },
    onDidChangeProjects: (cb: NonNullable<typeof mockState.projectsChangeListener>) => {
      mockState.setProjectsChangeListener(cb)
      return { dispose: () => {} }
    },
  }),
}))

const DOC_URI = 'file:///ws/README.md'
const DOC_DIR = { scheme: 'file', authority: '', path: '/ws' }
const C4_URI = {
  scheme: 'file',
  authority: '',
  path: '/ws/model.c4',
  fsPath: '/ws/model.c4',
  toString: () => 'file:///ws/model.c4',
}

const PROJECT_CLOUD: ResolvedProject = {
  id: 'cloud-system' as ProjectId,
  name: 'cloud-system',
  folderUri: 'file:///ws',
  scheme: 'file',
  authority: '',
  folderPath: '/ws',
  docs: ['file:///ws/model.c4'],
}

const PROJECT_OTHER: ResolvedProject = {
  id: 'other-project' as ProjectId,
  name: 'other-project',
  folderUri: 'file:///other',
  scheme: 'file',
  authority: '',
  folderPath: '/other',
  docs: ['file:///other/model.c4'],
}

function makeModel(versionTag: string): LayoutedLikeC4ModelData {
  return {
    _stage: 'layouted',
    projectId: 'cloud-system' as ProjectId,
    project: {
      id: 'cloud-system' as ProjectId,
      title: versionTag,
    },
    specification: {
      elements: {},
      relationships: {},
      deployments: {},
      tags: {},
      customColors: {},
    },
    elements: {},
    relations: {},
    deployments: {
      elements: {},
      relations: {},
    },
    globals: {
      predicates: {},
      dynamicPredicates: {},
      styles: {},
    },
    imports: {},
    views: {
      index: {
        _stage: 'layouted',
        _type: 'element',
        id: 'index',
        title: versionTag,
        hash: `hash-${versionTag}`,
        nodes: [],
        edges: [],
        bounds: { x: 0, y: 0, width: 100, height: 100 },
      },
    },
  } as unknown as LayoutedLikeC4ModelData
}

function makeProjectsPayload(extraOther = false) {
  return {
    'cloud-system': {
      folder: 'file:///ws',
      path: '.',
      config: { name: 'cloud-system', title: 'Cloud System' },
      docs: ['file:///ws/model.c4'],
    },
    ...(extraOther
      ? {
        'other-project': {
          folder: 'file:///other',
          path: '../other',
          config: { name: 'other-project', title: 'Other Project' },
          docs: ['file:///other/model.c4'],
        },
      }
      : {}),
  }
}

async function flushMicrotasks(): Promise<void> {
  await Promise.resolve()
  await Promise.resolve()
  await Promise.resolve()
}

function docEnv(uriString: string) {
  const parsed = new URL(uriString)
  return {
    currentDocument: {
      scheme: parsed.protocol.slice(0, -1),
      authority: parsed.host,
      path: parsed.pathname,
      toString: () => uriString,
    },
  }
}

function createMarkdownRenderer(
  cache: ReturnType<typeof useMarkdownModelCache>,
  isEnabled: () => boolean = () => true,
): MarkdownIt {
  return likec4MarkdownIt(new MarkdownIt(), {
    enabled: isEnabled,
    maxModelBytes: () => 2_097_152,
    maxHeight: () => 600,
    colorScheme: () => 'auto',
    panZoom: () => false,
    resolve: (docDir, explicit) => cache.resolve(docDir, explicit),
    snapshot: (project) => cache.getSnapshot(project),
    recordReferences: (docKey, referenced) => cache.recordReferences(docKey, referenced),
    clearDocument: (docKey) => cache.clearDocument(docKey),
    markPendingDiscovery: (docKey) => cache.markPendingDiscovery(docKey),
    beginRender: (docKey) => cache.beginRender(docKey),
    endRender: (docKey) => cache.endRender(docKey),
  })
}

describe('useMarkdownModelCache', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mockState.reset()
    mockState.textDocuments = [{
      uri: {
        scheme: 'file',
        authority: '',
        path: '/ws/README.md',
        toString: () => DOC_URI,
      },
    }]
  })

  afterEach(() => {
    mockState.reset()
    vi.useRealTimers()
  })

  it('marks cached snapshots stale on LSP stop and recovers automatically when LSP restarts', async () => {
    let modelVersion = 'v1'
    mockState.fetchProjects.mockImplementation(async () => makeProjectsPayload(true))
    mockState.fetchLayoutedModel.mockImplementation(async () => ({ model: makeModel(modelVersion) }))

    const cache = useMarkdownModelCache()
    await flushMicrotasks()

    const resolved = cache.resolve(DOC_DIR, undefined)
    expect(resolved).not.toBe('pending')

    cache.recordReferences(DOC_URI, [PROJECT_CLOUD])
    expect(cache.getSnapshot(PROJECT_CLOUD)).toBeUndefined()
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)

    const initialSnap = cache.getSnapshot(PROJECT_CLOUD)
    expect(initialSnap?.state).toBe('ok')
    expect(initialSnap?.data?.project.title).toBe('v1')
    expect(mockState.executeCommand).toHaveBeenCalledTimes(1)

    // Stop LSP after projects and snapshots are already populated
    mockState.stateChangeListener?.({ oldState: State.Running, newState: State.Stopped })

    const stoppedSnap = cache.getSnapshot(PROJECT_CLOUD)
    expect(stoppedSnap?.state).toBe('stale')
    expect(stoppedSnap?.message).toBe('LikeC4 language server is not ready.')
    expect(stoppedSnap?.data?.project.title).toBe('v1')

    // Uncached project during server stop immediately yields error without calling fetchLayoutedModel
    const fetchCountWhileStopped = mockState.fetchLayoutedModel.mock.calls.length
    const uncachedSnap = cache.getSnapshot(PROJECT_OTHER)
    expect(uncachedSnap?.state).toBe('error')
    expect(uncachedSnap?.message).toBe('LikeC4 language server is not ready.')
    expect(mockState.fetchLayoutedModel).toHaveBeenCalledTimes(fetchCountWhileStopped)

    // Preview refresh is triggered so user sees server-unavailable notice even when projects !== null
    await vi.advanceTimersByTimeAsync(60)
    expect(mockState.executeCommand).toHaveBeenCalledTimes(2)

    // Restart LSP with an updated model
    modelVersion = 'v2'
    mockState.stateChangeListener?.({ oldState: State.Stopped, newState: State.Running })
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)

    const recoveredSnap = cache.getSnapshot(PROJECT_CLOUD)
    expect(recoveredSnap?.state).toBe('ok')
    expect(recoveredSnap?.data?.project.title).toBe('v2')
    expect(mockState.executeCommand).toHaveBeenCalledTimes(3)
  })

  it('stops background layout computation when last likec4-view block is removed or doc is closed, and reloads when re-added', async () => {
    let modelVersion = 'v1'
    mockState.fetchProjects.mockImplementation(async () => makeProjectsPayload())
    mockState.fetchLayoutedModel.mockImplementation(async () => ({ model: makeModel(modelVersion) }))

    const cache = useMarkdownModelCache()
    await flushMicrotasks()

    // Document renders with likec4-view block -> fetches v1
    cache.recordReferences(DOC_URI, [PROJECT_CLOUD])
    expect(cache.getSnapshot(PROJECT_CLOUD)).toBeUndefined()
    await flushMicrotasks()
    vi.advanceTimersByTime(60)
    expect(mockState.fetchLayoutedModel).toHaveBeenCalledTimes(1)
    expect(cache.getSnapshot(PROJECT_CLOUD)?.data?.project.title).toBe('v1')

    // Remove last likec4-view block -> document becomes plain markdown
    cache.clearDocument(DOC_URI)

    // Subsequent model or diagnostics updates must not compute layout in background
    modelVersion = 'v2'
    mockState.modelChangeListener?.({ projectId: 'cloud-system' as ProjectId })
    mockState.diagnosticsListener?.({ uris: [C4_URI] })
    vi.advanceTimersByTime(100)
    await flushMicrotasks()
    expect(mockState.fetchLayoutedModel).toHaveBeenCalledTimes(1)

    // Re-adding a likec4-view block fetches latest v2 model
    cache.recordReferences(DOC_URI, [PROJECT_CLOUD])
    expect(cache.getSnapshot(PROJECT_CLOUD)).toBeUndefined()
    await flushMicrotasks()
    vi.advanceTimersByTime(60)
    expect(mockState.fetchLayoutedModel).toHaveBeenCalledTimes(2)
    expect(cache.getSnapshot(PROJECT_CLOUD)?.data?.project.title).toBe('v2')

    // Closing the markdown document also prunes snapshot & stops background layout
    mockState.closeDocListener?.({
      uri: {
        scheme: 'file',
        authority: '',
        path: '/ws/README.md',
        toString: () => DOC_URI,
      },
    })
    modelVersion = 'v3'
    mockState.modelChangeListener?.({ projectId: 'cloud-system' as ProjectId })
    vi.advanceTimersByTime(100)
    await flushMicrotasks()
    expect(mockState.fetchLayoutedModel).toHaveBeenCalledTimes(2)
  })

  it('discards an in-flight model fetch if the document reference is cleared before resolution', async () => {
    let resolveModel!: (res: { model: LayoutedLikeC4ModelData | null }) => void
    mockState.fetchProjects.mockImplementation(async () => makeProjectsPayload())
    mockState.fetchLayoutedModel.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveModel = resolve
        }),
    )

    const cache = useMarkdownModelCache()
    await flushMicrotasks()

    cache.recordReferences(DOC_URI, [PROJECT_CLOUD])
    expect(cache.getSnapshot(PROJECT_CLOUD)).toBeUndefined()

    // Document clears its last fence while fetch is still in flight
    cache.clearDocument(DOC_URI)
    resolveModel({ model: makeModel('v1') })
    await flushMicrotasks()
    vi.advanceTimersByTime(100)

    // Must not refresh preview or retain unreferenced snapshot for background updates
    expect(mockState.executeCommand).not.toHaveBeenCalled()
    mockState.modelChangeListener?.({ projectId: 'cloud-system' as ProjectId })
    await flushMicrotasks()
    expect(mockState.fetchLayoutedModel).toHaveBeenCalledTimes(1)
  })

  it('ignores late fetchProjects response arriving after LSP stop and recovers on subsequent Running', async () => {
    let modelVersion = 'v1'
    mockState.fetchProjects.mockImplementation(async () => makeProjectsPayload())
    mockState.fetchLayoutedModel.mockImplementation(async () => ({ model: makeModel(modelVersion) }))

    const cache = useMarkdownModelCache()
    await flushMicrotasks()

    cache.recordReferences(DOC_URI, [PROJECT_CLOUD])
    expect(cache.getSnapshot(PROJECT_CLOUD)).toBeUndefined()
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)
    expect(cache.getSnapshot(PROJECT_CLOUD)?.state).toBe('ok')
    expect(mockState.fetchLayoutedModel).toHaveBeenCalledTimes(1)

    // Start a projects refresh that remains in flight across Running -> Stopped
    let resolveLateProjects!: (projects: Record<string, unknown>) => void
    mockState.fetchProjects.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLateProjects = resolve
        }),
    )
    mockState.projectsChangeListener?.()
    await Promise.resolve()

    // Server stops before the previous session's fetchProjects resolves
    mockState.stateChangeListener?.({ oldState: State.Running, newState: State.Stopped })
    await vi.advanceTimersByTimeAsync(60)
    expect(cache.getSnapshot(PROJECT_CLOUD)?.state).toBe('stale')
    expect(cache.getSnapshot(PROJECT_CLOUD)?.message).toBe('LikeC4 language server is not ready.')

    // Late response from the previous session must be ignored and must not re-fetch layout
    resolveLateProjects(makeProjectsPayload())
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)

    expect(cache.getSnapshot(PROJECT_CLOUD)?.state).toBe('stale')
    expect(cache.getSnapshot(PROJECT_CLOUD)?.message).toBe('LikeC4 language server is not ready.')
    expect(mockState.fetchLayoutedModel).toHaveBeenCalledTimes(1)

    // Subsequent real Running event recovers automatically
    modelVersion = 'v2'
    mockState.stateChangeListener?.({ oldState: State.Stopped, newState: State.Running })
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)

    expect(mockState.fetchLayoutedModel).toHaveBeenCalledTimes(2)
    expect(cache.getSnapshot(PROJECT_CLOUD)?.state).toBe('ok')
    expect(cache.getSnapshot(PROJECT_CLOUD)?.data?.project.title).toBe('v2')
  })

  it('skips scanning tracked documents when clearing an untracked plain document while pruning removed refs', async () => {
    const manyProjects: Record<string, unknown> = {}
    const resolvedProjects: ResolvedProject[] = []
    for (let i = 0; i < 30; i++) {
      const id = `proj-${i}` as ProjectId
      manyProjects[id] = {
        folder: `file:///ws/${id}`,
        path: id,
        config: { name: id, title: id },
        docs: [`file:///ws/${id}/model.c4`],
      }
      resolvedProjects.push({
        id,
        name: id,
        folderUri: `file:///ws/${id}`,
        scheme: 'file',
        authority: '',
        folderPath: `/ws/${id}`,
        docs: [`file:///ws/${id}/model.c4`],
      })
    }

    let modelVersion = 'v1'
    mockState.fetchProjects.mockImplementation(async () => manyProjects)
    mockState.fetchLayoutedModel.mockImplementation(async () => ({ model: makeModel(modelVersion) }))

    const cache = useMarkdownModelCache()
    await flushMicrotasks()

    for (let i = 0; i < 30; i++) {
      cache.recordReferences(`file:///ws/doc-${i}.md`, [resolvedProjects[i]!])
      cache.getSnapshot(resolvedProjects[i]!)
    }
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)
    expect(mockState.fetchLayoutedModel).toHaveBeenCalledTimes(30)

    // Clearing an unrelated/never-tracked document must be O(1) with zero map scans
    const valuesSpy = vi.spyOn(Map.prototype, 'values')
    try {
      cache.clearDocument('file:///ws/PLAIN.md')
      expect(valuesSpy).not.toHaveBeenCalled()
    } finally {
      valuesSpy.mockRestore()
    }

    // Removing the last block of a tracked document still prunes that project
    cache.clearDocument('file:///ws/doc-0.md')
    modelVersion = 'v2'
    mockState.modelChangeListener?.({ projectId: 'proj-0' as ProjectId })
    await flushMicrotasks()
    expect(mockState.fetchLayoutedModel).toHaveBeenCalledTimes(30)

    // Re-adding a block fetches the latest model cleanly
    cache.recordReferences('file:///ws/doc-0.md', [resolvedProjects[0]!])
    expect(cache.getSnapshot(resolvedProjects[0]!)).toBeUndefined()
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)
    expect(mockState.fetchLayoutedModel).toHaveBeenCalledTimes(31)
    expect(cache.getSnapshot(resolvedProjects[0]!)?.data?.project.title).toBe('v2')
  })

  it('invalidates in-flight layout and project fetches across disable/re-enable so out-of-order old responses cannot overwrite newer models', async () => {
    mockState.fetchProjects.mockImplementation(async () => makeProjectsPayload())
    let resolveOldModel!: (res: { model: LayoutedLikeC4ModelData | null }) => void
    mockState.fetchLayoutedModel.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveOldModel = resolve
        }),
    )

    const cache = useMarkdownModelCache()
    await flushMicrotasks()

    // Start 1st layout request that remains in flight
    cache.recordReferences(DOC_URI, [PROJECT_CLOUD])
    expect(cache.getSnapshot(PROJECT_CLOUD)).toBeUndefined()

    // Disable then re-enable preview before 1st request resolves
    cache.setEnabled(false)
    let resolveNewModel!: (res: { model: LayoutedLikeC4ModelData | null }) => void
    mockState.fetchLayoutedModel.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveNewModel = resolve
        }),
    )
    cache.setEnabled(true)
    await flushMicrotasks()

    // Trigger 2nd layout request and resolve it first with 'new'
    cache.recordReferences(DOC_URI, [PROJECT_CLOUD])
    expect(cache.getSnapshot(PROJECT_CLOUD)).toBeUndefined()
    resolveNewModel({ model: makeModel('new') })
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)

    expect(cache.getSnapshot(PROJECT_CLOUD)?.state).toBe('ok')
    expect(cache.getSnapshot(PROJECT_CLOUD)?.data?.project.title).toBe('new')

    // Now resolve the stale 1st request out-of-order with 'old'
    resolveOldModel({ model: makeModel('old') })
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)

    expect(cache.getSnapshot(PROJECT_CLOUD)?.state).toBe('ok')
    expect(cache.getSnapshot(PROJECT_CLOUD)?.data?.project.title).toBe('new')

    // Also guard late fetchProjects() across disable/re-enable from overwriting newer projects/snapshots
    let resolveOldProjects!: (projects: Record<string, unknown>) => void
    mockState.fetchProjects.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveOldProjects = resolve
        }),
    )
    mockState.projectsChangeListener?.()
    await Promise.resolve()

    cache.setEnabled(false)
    mockState.fetchProjects.mockImplementation(async () => makeProjectsPayload())
    mockState.fetchLayoutedModel.mockImplementation(async () => ({ model: makeModel('re-enabled') }))
    cache.setEnabled(true)
    await flushMicrotasks()

    cache.recordReferences(DOC_URI, [PROJECT_CLOUD])
    expect(cache.getSnapshot(PROJECT_CLOUD)).toBeUndefined()
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)
    expect(cache.getSnapshot(PROJECT_CLOUD)?.data?.project.title).toBe('re-enabled')

    // Stale fetchProjects() resolving with an empty project list must not evict active snapshots
    resolveOldProjects({})
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)

    expect(cache.getSnapshot(PROJECT_CLOUD)?.state).toBe('ok')
    expect(cache.getSnapshot(PROJECT_CLOUD)?.data?.project.title).toBe('re-enabled')
  })

  it('shares in-flight initial layout requests across multiple fences and retries transient project discovery failures', async () => {
    // 1) Transient fetchProjects failure schedules backoff retry and recovers
    mockState.fetchProjects
      .mockRejectedValueOnce(new Error('transient startup failure'))
      .mockResolvedValue(makeProjectsPayload())
    mockState.fetchLayoutedModel.mockImplementation(async () => ({ model: makeModel('recovered') }))

    const cache = useMarkdownModelCache()
    await flushMicrotasks()

    expect(cache.resolve(DOC_DIR, undefined)).toEqual({
      ok: false,
      message: 'Failed to load LikeC4 projects: transient startup failure',
    })
    expect(mockState.fetchProjects).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1000)
    await flushMicrotasks()

    expect(mockState.fetchProjects).toHaveBeenCalledTimes(2)
    expect(cache.resolve(DOC_DIR, undefined)).toMatchObject({
      ok: true,
      project: PROJECT_CLOUD,
    })

    // 2) Multiple getSnapshot() calls during initial in-flight load trigger only one fetchLayoutedModel
    let resolveLayout!: (res: { model: LayoutedLikeC4ModelData | null }) => void
    mockState.fetchLayoutedModel.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveLayout = resolve
        }),
    )
    cache.recordReferences(DOC_URI, [PROJECT_CLOUD])
    expect(cache.getSnapshot(PROJECT_CLOUD)).toBeUndefined()
    expect(cache.getSnapshot(PROJECT_CLOUD)).toBeUndefined()
    expect(mockState.fetchLayoutedModel).toHaveBeenCalledTimes(1)

    resolveLayout({ model: makeModel('single-flight') })
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)

    expect(mockState.fetchLayoutedModel).toHaveBeenCalledTimes(1)
    expect(cache.getSnapshot(PROJECT_CLOUD)?.data?.project.title).toBe('single-flight')
  })

  it('marks first-load partial models separately from stale fallback of a saved valid snapshot', async () => {
    mockState.fetchProjects.mockImplementation(async () => makeProjectsPayload())
    mockState.diagnostics = [
      [
        C4_URI,
        [
          {
            severity: 0,
            source: 'likec4',
            range: { start: { line: 4 } },
            message: 'syntax issue',
          },
        ],
      ],
    ]
    mockState.fetchLayoutedModel.mockResolvedValue({ model: makeModel('partial-v1') })

    const cache = useMarkdownModelCache()
    await flushMicrotasks()

    cache.recordReferences(DOC_URI, [PROJECT_CLOUD])
    expect(cache.getSnapshot(PROJECT_CLOUD)).toBeUndefined()
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)

    const partial = cache.getSnapshot(PROJECT_CLOUD)
    expect(partial?.state).toBe('stale')
    expect(partial?.staleKind).toBe('partial')

    // Now clear diagnostics -> valid snapshot saved -> new diagnostic yields 'last-valid'
    mockState.diagnostics = []
    mockState.fetchLayoutedModel.mockResolvedValue({ model: makeModel('valid-v2') })
    mockState.modelChangeListener?.({ projectId: PROJECT_CLOUD.id })
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)
    expect(cache.getSnapshot(PROJECT_CLOUD)?.state).toBe('ok')

    mockState.diagnostics = [
      [
        C4_URI,
        [
          {
            severity: 0,
            source: 'likec4',
            range: { start: { line: 9 } },
            message: 'broken later',
          },
        ],
      ],
    ]
    mockState.diagnosticsListener?.({ uris: [C4_URI] })
    await vi.advanceTimersByTimeAsync(60)

    const fallback = cache.getSnapshot(PROJECT_CLOUD)
    expect(fallback?.state).toBe('stale')
    expect(fallback?.staleKind).toBe('last-valid')
    expect(fallback?.data?.project.title).toBe('valid-v2')
  })

  it('defers no-workspace-sources refresh until the markdown preview tab appears', async () => {
    mockState.isActivated.value = false
    mockState.hasOpenPreviewTab = false

    const cache = useMarkdownModelCache()

    expect(cache.resolve(DOC_DIR, undefined)).toBe('pending')
    cache.markPendingDiscovery(DOC_URI)

    // Workspace scan finishes while the preview tab is not yet present in tabGroups
    cache.setWorkspaceHasSources(false)
    await vi.advanceTimersByTimeAsync(60)
    expect(mockState.executeCommand).not.toHaveBeenCalled()

    // Once the markdown preview tab opens, the deferred forced refresh fires
    mockState.hasOpenPreviewTab = true
    mockState.tabGroupsListener?.()
    await vi.advanceTimersByTimeAsync(60)
    expect(mockState.executeCommand).toHaveBeenCalledTimes(1)
    expect(mockState.executeCommand).toHaveBeenCalledWith('markdown.preview.refresh')
  })

  it('defers normal project layout updates until the preview tab registers and drops them if document closes', async () => {
    mockState.fetchProjects.mockImplementation(async () => makeProjectsPayload())
    let resolveLayout!: (res: { model: LayoutedLikeC4ModelData | null }) => void
    mockState.fetchLayoutedModel.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveLayout = resolve
        }),
    )
    mockState.hasOpenPreviewTab = false

    const cache = useMarkdownModelCache()
    await flushMicrotasks()

    const md = createMarkdownRenderer(cache)
    const html1 = md.render('```likec4-view\nindex\n```\n', docEnv(DOC_URI))
    expect(html1).toContain('Loading LikeC4 model…')

    resolveLayout({ model: makeModel('layout-ready') })
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)
    expect(mockState.executeCommand).not.toHaveBeenCalled()

    // Registering the preview tab later replays the deferred project-scoped refresh
    mockState.hasOpenPreviewTab = true
    mockState.tabGroupsListener?.()
    await vi.advanceTimersByTimeAsync(60)
    expect(mockState.executeCommand).toHaveBeenCalledTimes(1)
    expect(mockState.executeCommand).toHaveBeenCalledWith('markdown.preview.refresh')

    const html2 = md.render('```likec4-view\nindex\n```\n', docEnv(DOC_URI))
    expect(html2).toContain('"state":"ok"')

    // If the document closes before the tab appears for a subsequent deferred update, no refresh fires
    mockState.executeCommand.mockClear()
    mockState.hasOpenPreviewTab = false
    mockState.fetchLayoutedModel.mockResolvedValue({ model: makeModel('layout-v2') })
    mockState.modelChangeListener?.({ projectId: PROJECT_CLOUD.id })
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)
    expect(mockState.executeCommand).not.toHaveBeenCalled()

    mockState.closeDocListener?.({ uri: docEnv(DOC_URI).currentDocument })
    mockState.hasOpenPreviewTab = true
    mockState.tabGroupsListener?.()
    await vi.advanceTimersByTimeAsync(60)
    expect(mockState.executeCommand).not.toHaveBeenCalled()
  })

  it('preserves deferred empty-workspace refresh for doc A when doc B renders first', async () => {
    const docAUri = 'file:///ws/A.md'
    const docBUri = 'file:///ws/B.md'
    mockState.textDocuments = [
      { uri: docEnv(docAUri).currentDocument },
      { uri: docEnv(docBUri).currentDocument },
    ]
    mockState.isActivated.value = false
    mockState.hasOpenPreviewTab = false

    const cache = useMarkdownModelCache()
    const md = createMarkdownRenderer(cache)

    // Document A renders while workspace scan is still pending and preview tab is not yet registered
    const htmlA1 = md.render('```likec4-view\nindex\n```\n', docEnv(docAUri))
    expect(htmlA1).toContain('Loading LikeC4 model…')

    cache.setWorkspaceHasSources(false)
    await vi.advanceTimersByTimeAsync(60)
    expect(mockState.executeCommand).not.toHaveBeenCalled()

    // Document B renders and settles immediately to "No LikeC4 project found", ending B's render
    const htmlB = md.render('```likec4-view\nindex\n```\n', docEnv(docBUri))
    expect(htmlB).toContain('No LikeC4 project found in this workspace.')

    // When document A's preview tab subsequently registers, its deferred refresh must still fire
    mockState.hasOpenPreviewTab = true
    mockState.tabGroupsListener?.()
    await vi.advanceTimersByTimeAsync(60)
    expect(mockState.executeCommand).toHaveBeenCalledTimes(1)
    expect(mockState.executeCommand).toHaveBeenCalledWith('markdown.preview.refresh')

    const htmlA2 = md.render('```likec4-view\nindex\n```\n', docEnv(docAUri))
    expect(htmlA2).toContain('No LikeC4 project found in this workspace.')
  })

  it('clears deferred empty-workspace refresh when the waiting document itself re-renders fresh', async () => {
    const docAUri = 'file:///ws/A.md'
    mockState.textDocuments = [{ uri: docEnv(docAUri).currentDocument }]
    mockState.isActivated.value = false
    mockState.hasOpenPreviewTab = false

    const cache = useMarkdownModelCache()
    const md = createMarkdownRenderer(cache)

    const htmlA1 = md.render('```likec4-view\nindex\n```\n', docEnv(docAUri))
    expect(htmlA1).toContain('Loading LikeC4 model…')

    cache.setWorkspaceHasSources(false)
    await vi.advanceTimersByTimeAsync(60)
    expect(mockState.executeCommand).not.toHaveBeenCalled()

    // Document A itself renders fresh with the settled no-project message before tab registration
    const htmlA2 = md.render('```likec4-view\nindex\n```\n', docEnv(docAUri))
    expect(htmlA2).toContain('No LikeC4 project found in this workspace.')

    mockState.hasOpenPreviewTab = true
    mockState.tabGroupsListener?.()
    await vi.advanceTimersByTimeAsync(60)
    expect(mockState.executeCommand).not.toHaveBeenCalled()
  })

  it('defers disable refresh once until preview tab registers, and cancels if closed or re-enabled', async () => {
    let previewEnabled = true
    mockState.fetchProjects.mockImplementation(async () => makeProjectsPayload())
    mockState.fetchLayoutedModel.mockResolvedValue({ model: makeModel('v1') })
    mockState.hasOpenPreviewTab = false

    const cache = useMarkdownModelCache()
    await flushMicrotasks()

    const md = createMarkdownRenderer(cache, () => previewEnabled)
    const htmlEnabled = md.render('```likec4-view\nindex\n```\n', docEnv(DOC_URI))
    expect(htmlEnabled).toContain('class="likec4-view"')

    // Disable preview before VS Code registers the preview tab in tabGroups
    previewEnabled = false
    cache.setEnabled(false)
    await vi.advanceTimersByTimeAsync(60)
    expect(mockState.executeCommand).not.toHaveBeenCalled()

    // Registering the preview tab delivers the deferred disable refresh once within 500ms
    mockState.hasOpenPreviewTab = true
    mockState.tabGroupsListener?.()
    await vi.advanceTimersByTimeAsync(500)
    expect(mockState.executeCommand).toHaveBeenCalledTimes(1)
    expect(mockState.executeCommand).toHaveBeenCalledWith('markdown.preview.refresh')

    // Re-rendering while disabled outputs raw fenced code instead of .likec4-view
    const htmlDisabled = md.render('```likec4-view\nindex\n```\n', docEnv(DOC_URI))
    expect(htmlDisabled).not.toContain('class="likec4-view"')
    expect(htmlDisabled).toContain('<code class="language-likec4-view">')

    // Repeated tab events do not re-trigger the already delivered disable refresh
    mockState.tabGroupsListener?.()
    await vi.advanceTimersByTimeAsync(100)
    expect(mockState.executeCommand).toHaveBeenCalledTimes(1)

    // Closing the document before tab registration drops the deferred disable refresh
    mockState.executeCommand.mockClear()
    previewEnabled = true
    mockState.hasOpenPreviewTab = false
    cache.setEnabled(true)
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)
    md.render('```likec4-view\nindex\n```\n', docEnv(DOC_URI))
    previewEnabled = false
    cache.setEnabled(false)
    await vi.advanceTimersByTimeAsync(60)
    mockState.closeDocListener?.({ uri: docEnv(DOC_URI).currentDocument })
    mockState.hasOpenPreviewTab = true
    mockState.tabGroupsListener?.()
    await vi.advanceTimersByTimeAsync(500)
    expect(mockState.executeCommand).not.toHaveBeenCalled()

    // Re-enabling before tab registration cancels the stale disable refresh
    mockState.executeCommand.mockClear()
    mockState.hasOpenPreviewTab = false
    previewEnabled = true
    cache.setEnabled(true)
    await flushMicrotasks()
    await vi.advanceTimersByTimeAsync(60)
    md.render('```likec4-view\nindex\n```\n', docEnv(DOC_URI))
    previewEnabled = false
    cache.setEnabled(false)
    await vi.advanceTimersByTimeAsync(60)
    previewEnabled = true
    cache.setEnabled(true)
    await vi.advanceTimersByTimeAsync(60)
    expect(mockState.executeCommand).not.toHaveBeenCalled()

    mockState.hasOpenPreviewTab = true
    mockState.tabGroupsListener?.()
    await vi.advanceTimersByTimeAsync(500)
    // Only the enable refresh fires; verify explicit render while enabled still emits .likec4-view
    expect(mockState.executeCommand).toHaveBeenCalledTimes(1)
    expect(mockState.executeCommand).toHaveBeenCalledWith('markdown.preview.refresh')
    expect(md.render('```likec4-view\nindex\n```\n', docEnv(DOC_URI))).toContain('class="likec4-view"')
  })
})
