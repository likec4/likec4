import type { ProjectId } from '@likec4/core/types'
import type { ProjectSnapshot } from './types.ts'
import { loggable } from '@likec4/log'
import { posix } from 'pathe'
import { defineService, useDisposable, watch } from 'reactive-vscode'
import * as vscode from 'vscode'
import { State } from 'vscode-languageclient'
import { config } from '../config.ts'
import { useExtensionLogger } from '../useExtensionLogger.ts'
import { useIsActivated } from '../useIsActivated.ts'
import { useRpc } from '../useRpc.ts'
import { hasOpenTabWithViewType, isLikeC4Source } from '../utils.ts'
import { jsonForScript } from './html.ts'
import { projectKey } from './markdownItPlugin.ts'
import { RefreshScheduler } from './refresh.ts'
import {
  type ProjectResolution,
  type ResolvedProject,
  type UriLocation,
  documentDirOf,
  documentUriOf,
  fromRpcProjects,
  isWithinLocation,
  normalizeUri,
  resolveProject,
} from './resolveProject.ts'
import { sha1Hex } from './sha1.ts'

const textEncoder = new TextEncoder()
const SERVER_NOT_READY_MESSAGE = 'LikeC4 language server is not ready.'
const PROJECTS_RETRY_DELAYS_MS = [1000, 2000, 4000] as const

function uriLocationKey(loc: UriLocation): string {
  return `${loc.scheme}://${loc.authority}${loc.path}`
}

function projectsSignature(list: ReadonlyArray<ResolvedProject>): string {
  return list.map((p) => `${projectKey(p)}@${p.folderUri}`).sort().join('|')
}

function makeErrorSnapshot(message: string): ProjectSnapshot {
  return {
    hash: sha1Hex(`error:${message}`),
    state: 'error',
    message,
    viewIds: new Set(),
  }
}

interface DeferredDocRefresh {
  all: boolean
  force: boolean
  projectKeys: Set<string>
  reasons: Set<string>
}

export const useMarkdownModelCache = defineService(() => {
  const { logger } = useExtensionLogger('markdown')
  const rpc = useRpc()
  const isActivated = useIsActivated()

  let enabled = config.markdownPreview.enabled === true
  let workspaceHasSources: boolean | null = null
  let serverUnavailable = false
  let serverEpoch = 0
  let projectsError: string | null = null
  let projects: ResolvedProject[] | null = null
  let activeProjectsFetchEpoch: number | null = null
  let projectsDirty = false
  let pendingProjectsReason = ''
  let projectsRetryTimer: ReturnType<typeof setTimeout> | undefined
  let projectsRetryAttempt = 0
  let pendingWildcardUntrackedForce = false
  let deferredUntrackedForceReason: string | null = null
  let disposed = false

  const snapshots = new Map<string, ProjectSnapshot>()
  const lastValid = new Map<string, { snap: ProjectSnapshot; prev?: ProjectSnapshot | undefined; okAt: number }>()
  const inflightModels = new Map<string, number>()
  const dirtyModels = new Set<string>()
  const diagTimers = new Map<string, ReturnType<typeof setTimeout>>()
  const docRefs = new Map<string, Set<string>>()
  const pendingDiscoveryDocs = new Set<string>()
  const pendingWildcardRefreshDocs = new Set<string>()
  const deferredDocRefreshes = new Map<string, DeferredDocRefresh>()
  const docToProject = new Map<string, ResolvedProject>()

  function isDocumentOpen(docUri: string): boolean {
    return pendingDiscoveryDocs.has(docUri)
      || vscode.workspace.textDocuments.some((doc) => documentUriOf(doc.uri) === docUri)
  }

  function getOrCreateDeferredDoc(docKey: string): DeferredDocRefresh {
    let entry = deferredDocRefreshes.get(docKey)
    if (!entry) {
      entry = {
        all: false,
        force: false,
        projectKeys: new Set(),
        reasons: new Set(),
      }
      deferredDocRefreshes.set(docKey, entry)
    }
    return entry
  }

  function clearDeferredRefreshes(): void {
    pendingWildcardRefreshDocs.clear()
    pendingWildcardUntrackedForce = false
    deferredDocRefreshes.clear()
    deferredUntrackedForceReason = null
  }

  const scheduler = new RefreshScheduler({
    documentsReferencing(keys) {
      const result: string[] = []
      for (const [docUri, referenced] of docRefs) {
        if (keys.some((k) => referenced.has(k))) {
          result.push(docUri)
        }
      }
      return result
    },
    hasOpenPreview: () => hasOpenTabWithViewType((vt) => /markdown\.preview/i.test(vt)),
    hasTrackedDocuments: () => docRefs.size > 0 || pendingDiscoveryDocs.size > 0,
    isDocumentOpen,
    refresh(reason) {
      clearDeferredRefreshes()
      logger.debug`refresh markdown preview (${reason})`
      return vscode.commands.executeCommand('markdown.preview.refresh')
    },
    onSkippedNoPreview({ keys, reason, force }) {
      if (!enabled) {
        return
      }
      if (keys.includes('*')) {
        for (const docKey of pendingWildcardRefreshDocs) {
          const entry = getOrCreateDeferredDoc(docKey)
          entry.all = true
          entry.force ||= force
          if (reason) {
            entry.reasons.add(reason)
          }
        }
        pendingWildcardRefreshDocs.clear()
        if (pendingWildcardUntrackedForce) {
          pendingWildcardUntrackedForce = false
          if (force) {
            deferredUntrackedForceReason = deferredUntrackedForceReason
              ? `${deferredUntrackedForceReason}; ${reason}`
              : reason
          }
        }
      }
      const projectKeys = keys.filter((k) => k !== '*')
      if (projectKeys.length > 0) {
        for (const [docKey, referenced] of docRefs) {
          if (!isDocumentOpen(docKey)) {
            continue
          }
          const matched = projectKeys.filter((k) => referenced.has(k))
          if (matched.length === 0) {
            continue
          }
          const entry = getOrCreateDeferredDoc(docKey)
          for (const k of matched) {
            entry.projectKeys.add(k)
          }
          if (reason) {
            entry.reasons.add(reason)
          }
        }
      }
    },
    onLoopSuppressed(reason) {
      logger.warn('Suppressed rapid markdown preview refresh loop', { reason })
    },
  })

  function scheduleRefreshAll(reason: string, options?: { force?: boolean; docs?: ReadonlyArray<string> }): void {
    const docs = options?.docs ?? []
    for (const docKey of docs) {
      pendingWildcardRefreshDocs.add(docKey)
    }
    if (options?.force && docs.length === 0) {
      pendingWildcardUntrackedForce = true
    }
    scheduler.refreshAll(reason, options?.force !== undefined ? { force: options.force } : undefined)
  }

  function flushDeferredNoPreviewRefreshes(): void {
    if (!enabled || !hasOpenTabWithViewType((vt) => /markdown\.preview/i.test(vt))) {
      return
    }
    const wildcardDocs: string[] = []
    let needForce = false
    const allReasons = new Set<string>()
    const projectKeys = new Set<string>()
    const projectReasons = new Set<string>()

    for (const [docKey, entry] of deferredDocRefreshes) {
      if (entry.all) {
        wildcardDocs.push(docKey)
        needForce ||= entry.force
        for (const reason of entry.reasons) {
          allReasons.add(reason)
        }
      } else if (entry.projectKeys.size > 0 && isDocumentOpen(docKey)) {
        const referenced = docRefs.get(docKey)
        if (!referenced || referenced.size === 0) {
          continue
        }
        let hasMatched = false
        for (const key of entry.projectKeys) {
          if (referenced.has(key)) {
            projectKeys.add(key)
            hasMatched = true
          }
        }
        if (hasMatched) {
          for (const reason of entry.reasons) {
            projectReasons.add(reason)
          }
        }
      }
    }

    const untrackedForceReason = deferredUntrackedForceReason
    deferredDocRefreshes.clear()
    deferredUntrackedForceReason = null

    if (wildcardDocs.length > 0 || untrackedForceReason !== null) {
      if (untrackedForceReason !== null) {
        needForce = true
        if (untrackedForceReason) {
          allReasons.add(untrackedForceReason)
        }
      }
      scheduleRefreshAll([...allReasons].join('; ') || 'preview opened', {
        force: needForce,
        docs: wildcardDocs,
      })
    }
    if (projectKeys.size > 0) {
      scheduler.projectsChanged([...projectKeys], [...projectReasons].join('; ') || 'preview opened')
    }
  }

  useDisposable({
    dispose() {
      disposed = true
      clearDeferredRefreshes()
      resetInflightSession(true)
      scheduler.dispose()
      docRefs.clear()
      pendingDiscoveryDocs.clear()
      docToProject.clear()
    },
  })

  if (typeof vscode.window.tabGroups?.onDidChangeTabs === 'function') {
    useDisposable(
      vscode.window.tabGroups.onDidChangeTabs(() => {
        flushDeferredNoPreviewRefreshes()
      }),
    )
  }

  function clearProjectsRetry(): void {
    if (projectsRetryTimer !== undefined) {
      clearTimeout(projectsRetryTimer)
      projectsRetryTimer = undefined
    }
  }

  function resetInflightSession(clearSnapshots = false): void {
    serverEpoch++
    clearProjectsRetry()
    projectsRetryAttempt = 0
    activeProjectsFetchEpoch = null
    projectsDirty = false
    pendingProjectsReason = ''
    inflightModels.clear()
    dirtyModels.clear()
    if (clearSnapshots) {
      for (const timer of diagTimers.values()) {
        clearTimeout(timer)
      }
      diagTimers.clear()
      snapshots.clear()
      lastValid.clear()
    }
  }

  function isStaleEpoch(epoch: number): boolean {
    return disposed || !enabled || serverUnavailable || epoch !== serverEpoch
  }

  function hasReferencingDocument(key: string): boolean {
    for (const referenced of docRefs.values()) {
      if (referenced.has(key)) {
        return true
      }
    }
    return false
  }

  function pruneUnreferencedProjects(candidateKeys: Iterable<string>): void {
    for (const key of candidateKeys) {
      if (hasReferencingDocument(key)) {
        continue
      }
      snapshots.delete(key)
      lastValid.delete(key)
      dirtyModels.delete(key)
      const timer = diagTimers.get(key)
      if (timer) {
        clearTimeout(timer)
        diagTimers.delete(key)
      }
    }
  }

  function diagnosticOwnerProject(uri: vscode.Uri): ResolvedProject | undefined {
    if (!projects || projects.length === 0) {
      return undefined
    }
    const targetUri = documentUriOf(uri)
    if (targetUri) {
      const targetLoc = normalizeUri(targetUri)
      const direct = docToProject.get(uriLocationKey(targetLoc))
      if (direct) {
        return direct
      }
    }
    const dir = documentDirOf(uri)
    if (!dir) {
      return undefined
    }
    const resolved = resolveProject(dir, undefined, projects)
    if (!resolved.ok) {
      return undefined
    }
    const project = resolved.project
    return isWithinLocation(dir, {
        scheme: project.scheme,
        authority: project.authority,
        path: project.folderPath,
      })
      ? project
      : undefined
  }

  function projectDiagnosticError(projectId: ProjectId): string | undefined {
    const errors: Array<{ file: string; line: number; message: string }> = []
    for (const [uri, diagnostics] of vscode.languages.getDiagnostics()) {
      const errDiags = diagnostics.filter(
        (d) => d.severity === vscode.DiagnosticSeverity.Error && (d.source === 'likec4' || isLikeC4Source(uri.path)),
      )
      if (errDiags.length === 0) {
        continue
      }
      const owner = diagnosticOwnerProject(uri)
      if (!owner || owner.id !== projectId) {
        continue
      }
      const file = posix.basename(uri.path) || uri.fsPath
      for (const d of errDiags) {
        errors.push({ file, line: d.range.start.line + 1, message: d.message })
      }
    }
    if (errors.length === 0) {
      return undefined
    }
    const first = errors[0]!
    const extra = errors.length > 1 ? ` (+${errors.length - 1} more)` : ''
    return `${first.file}:${first.line}: ${first.message}${extra}`
  }

  function buildStaleOrErrorSnapshot(projectId: ProjectId, message: string, fromDiagnostics: boolean): ProjectSnapshot {
    const valid = lastValid.get(projectId)
    const fallback = valid && fromDiagnostics && Date.now() - valid.okAt < 600 && valid.prev
      ? valid.prev
      : valid?.snap
    if (fallback?.data) {
      return {
        ...fallback,
        state: 'stale',
        staleKind: 'last-valid',
        message,
      }
    }
    return makeErrorSnapshot(message)
  }

  async function fetchProjectModel(projectId: ProjectId, reason: string): Promise<void> {
    if (disposed || !enabled || !isActivated.value || serverUnavailable) {
      return
    }
    const key = projectId
    const epoch = serverEpoch
    if (inflightModels.get(key) === epoch) {
      dirtyModels.add(key)
      return
    }
    inflightModels.set(key, epoch)
    try {
      const diagError = projectDiagnosticError(projectId)
      const fromDiagnostics = reason === 'diagnostics changed'
      let next: ProjectSnapshot | undefined
      let validToSave: { snap: ProjectSnapshot; prev?: ProjectSnapshot | undefined; okAt: number } | undefined

      if (diagError && fromDiagnostics && lastValid.has(key)) {
        next = buildStaleOrErrorSnapshot(projectId, diagError, true)
      } else {
        try {
          const { model } = await rpc.fetchLayoutedModel(projectId)
          if (isStaleEpoch(epoch) || !hasReferencingDocument(key)) {
            return
          }
          if (!model) {
            logger.warn`layouted model is empty for project "${projectId}" (${reason})`
            next = buildStaleOrErrorSnapshot(
              projectId,
              diagError ?? `Failed to load layouted model for project "${projectId}".`,
              false,
            )
          } else {
            const modelJson = jsonForScript(model)
            const modelBytes = textEncoder.encode(modelJson).byteLength
            const hash = sha1Hex(modelJson).slice(0, 16)
            const viewIds = new Set(Object.keys(model.views))
            if (diagError) {
              const valid = lastValid.get(key)
              if (valid?.snap.data) {
                next = buildStaleOrErrorSnapshot(projectId, diagError, false)
              } else if (viewIds.size > 0) {
                next = {
                  hash,
                  state: 'stale',
                  staleKind: 'partial',
                  message: diagError,
                  viewIds,
                  data: model,
                  modelJson,
                  modelBytes,
                }
              } else {
                next = makeErrorSnapshot(diagError)
              }
            } else {
              next = {
                hash,
                state: 'ok',
                viewIds,
                data: model,
                modelJson,
                modelBytes,
              }
              const prevValid = lastValid.get(key)?.snap
              validToSave = {
                snap: next,
                prev: prevValid && prevValid.hash !== next.hash ? prevValid : lastValid.get(key)?.prev,
                okAt: Date.now(),
              }
            }
          }
        } catch (err) {
          if (isStaleEpoch(epoch) || !hasReferencingDocument(key)) {
            return
          }
          const caught = err instanceof Error ? err.message : loggable(err)
          logger.warn('Failed to fetch layouted model for project {projectId}', { projectId, reason, error: err })
          next = buildStaleOrErrorSnapshot(projectId, diagError ?? caught, false)
        }
      }

      if (isStaleEpoch(epoch) || !hasReferencingDocument(key) || !next) {
        return
      }
      if (validToSave) {
        lastValid.set(key, validToSave)
      }
      const prev = snapshots.get(key)
      if (
        !prev || prev.hash !== next.hash || prev.state !== next.state || prev.staleKind !== next.staleKind
        || prev.message !== next.message
      ) {
        snapshots.set(key, next)
        scheduler.projectsChanged([key], reason)
      }
    } finally {
      if (inflightModels.get(key) === epoch) {
        inflightModels.delete(key)
        if (dirtyModels.delete(key) && isActivated.value && !isStaleEpoch(epoch) && hasReferencingDocument(key)) {
          void fetchProjectModel(projectId, 'coalesced update')
        }
      }
    }
  }

  async function refreshProjects(reason: string): Promise<void> {
    if (disposed || !enabled || !isActivated.value || serverUnavailable) {
      return
    }
    const epoch = serverEpoch
    if (activeProjectsFetchEpoch === epoch) {
      projectsDirty = true
      pendingProjectsReason = reason
      return
    }
    activeProjectsFetchEpoch = epoch
    try {
      const raw = await rpc.fetchProjects()
      if (!isActivated.value || isStaleEpoch(epoch)) {
        return
      }
      clearProjectsRetry()
      projectsRetryAttempt = 0
      const next = fromRpcProjects(raw)
      projectsError = null
      const prevProjects = projects ?? []
      const prevIds = new Set(prevProjects.map((p) => projectKey(p)))
      const nextIds = new Set(next.map((p) => projectKey(p)))
      const layoutChanged = projects === null || projectsSignature(prevProjects) !== projectsSignature(next)
      projects = next
      logger.info`loaded ${next.length} LikeC4 project(s) for markdown preview (${reason})`

      docToProject.clear()
      for (const project of next) {
        for (const doc of project.docs) {
          const docKey = uriLocationKey(normalizeUri(doc))
          if (!docToProject.has(docKey)) {
            docToProject.set(docKey, project)
          }
        }
      }

      const removed: string[] = []
      for (const oldKey of prevIds) {
        if (!nextIds.has(oldKey)) {
          snapshots.delete(oldKey)
          lastValid.delete(oldKey)
          removed.push(oldKey)
        }
      }

      const pendingDocs = [...pendingDiscoveryDocs]
      const hadPendingDocs = pendingDocs.length > 0
      pendingDiscoveryDocs.clear()

      if (removed.length > 0) {
        scheduler.projectsChanged(removed, reason)
      }
      if (hadPendingDocs || (layoutChanged && docRefs.size > 0)) {
        const affectedDocs = [...new Set([...pendingDocs, ...(layoutChanged ? docRefs.keys() : [])])]
        scheduleRefreshAll(reason, { force: hadPendingDocs, docs: affectedDocs })
      }

      for (const project of next) {
        const key = projectKey(project)
        if (hasReferencingDocument(key)) {
          void fetchProjectModel(project.id, reason)
        }
      }
    } catch (err) {
      if (isStaleEpoch(epoch)) {
        return
      }
      const caught = err instanceof Error ? err.message : loggable(err)
      logger.warn('Failed to fetch LikeC4 projects for markdown preview', { reason, error: err })
      if (projects === null) {
        projectsError = `Failed to load LikeC4 projects: ${caught}`
        if (pendingDiscoveryDocs.size > 0 || docRefs.size > 0) {
          scheduleRefreshAll('project fetch failed', {
            docs: [...new Set([...pendingDiscoveryDocs, ...docRefs.keys()])],
          })
        }
        const retryDelay = PROJECTS_RETRY_DELAYS_MS[projectsRetryAttempt]
        if (retryDelay !== undefined && projectsRetryTimer === undefined) {
          projectsRetryAttempt++
          projectsRetryTimer = setTimeout(() => {
            projectsRetryTimer = undefined
            if (!isStaleEpoch(epoch) && isActivated.value && projects === null) {
              void refreshProjects('retry project discovery')
            }
          }, retryDelay)
        }
      }
    } finally {
      if (activeProjectsFetchEpoch === epoch) {
        activeProjectsFetchEpoch = null
        if (projectsDirty && isActivated.value && !isStaleEpoch(epoch)) {
          const nextReason = pendingProjectsReason || 'projects changed'
          projectsDirty = false
          pendingProjectsReason = ''
          void refreshProjects(nextReason)
        }
      }
    }
  }

  useDisposable(
    rpc.client.onDidChangeState(({ oldState, newState }) => {
      if (disposed) {
        return
      }
      if (newState === State.Running) {
        serverEpoch++
        clearProjectsRetry()
        projectsRetryAttempt = 0
        const wasUnavailable = serverUnavailable || projectsError !== null
        serverUnavailable = false
        projectsError = null
        if (enabled && isActivated.value && (projects === null || wasUnavailable)) {
          void refreshProjects('language server ready')
        }
        return
      }
      if (
        newState === State.StartFailed
        || (newState === State.Stopped && (oldState === State.Starting || oldState === State.Running))
      ) {
        serverUnavailable = true
        resetInflightSession()
        for (const [key, snap] of snapshots.entries()) {
          snapshots.set(
            key,
            snap.data
              ? {
                ...snap,
                state: 'stale',
                staleKind: snap.staleKind ?? 'last-valid',
                message: SERVER_NOT_READY_MESSAGE,
              }
              : makeErrorSnapshot(SERVER_NOT_READY_MESSAGE),
          )
        }
        if (enabled) {
          logger.warn('LikeC4 language server is not ready for markdown preview', { oldState, newState })
          if (pendingDiscoveryDocs.size > 0 || docRefs.size > 0) {
            scheduleRefreshAll('language server not ready', {
              docs: [...new Set([...pendingDiscoveryDocs, ...docRefs.keys()])],
            })
          }
        }
      }
    }),
  )

  watch(
    () => isActivated.value,
    (active) => {
      if (active) {
        workspaceHasSources = true
        serverUnavailable = false
        projectsError = null
        if (enabled) {
          void refreshProjects('language server ready')
        }
      }
    },
    { immediate: true },
  )

  rpc.onDidChangeProjects(() => {
    if (!enabled) {
      return
    }
    projectsError = null
    void refreshProjects('projects changed')
  })

  rpc.onDidChangeModel(({ projectId }) => {
    if (!enabled || !isActivated.value || serverUnavailable) {
      return
    }
    if (hasReferencingDocument(projectId)) {
      void fetchProjectModel(projectId, 'model changed')
    } else {
      pruneUnreferencedProjects([projectId])
    }
  })

  function scheduleDiagnosticsSync(projectId: ProjectId): void {
    const existing = diagTimers.get(projectId)
    if (existing) {
      clearTimeout(existing)
    }
    diagTimers.set(
      projectId,
      setTimeout(() => {
        diagTimers.delete(projectId)
        if (!enabled || !isActivated.value || serverUnavailable) {
          return
        }
        if (hasReferencingDocument(projectId)) {
          void fetchProjectModel(projectId, 'diagnostics changed')
        } else {
          pruneUnreferencedProjects([projectId])
        }
      }, 40),
    )
  }

  useDisposable(
    vscode.languages.onDidChangeDiagnostics((event) => {
      if (!enabled || !isActivated.value || !projects || (docRefs.size === 0 && pendingDiscoveryDocs.size === 0)) {
        return
      }
      const affected = new Set<ProjectId>()
      for (const uri of event.uris) {
        const owner = diagnosticOwnerProject(uri)
        if (owner) {
          affected.add(owner.id)
        }
      }
      for (const projectId of affected) {
        scheduleDiagnosticsSync(projectId)
      }
    }),
  )

  useDisposable(
    vscode.workspace.onDidCloseTextDocument((doc) => {
      const key = documentUriOf(doc.uri)
      if (key) {
        clearDocument(key)
      }
    }),
  )

  function setWorkspaceHasSources(hasSources: boolean): void {
    workspaceHasSources = hasSources
    if (!hasSources && enabled && pendingDiscoveryDocs.size > 0) {
      const affectedDocs = [...pendingDiscoveryDocs]
      pendingDiscoveryDocs.clear()
      scheduleRefreshAll('no workspace sources', { force: true, docs: affectedDocs })
    }
  }

  function setEnabled(next: boolean): void {
    if (enabled === next) {
      return
    }
    enabled = next
    if (enabled) {
      if (isActivated.value) {
        void refreshProjects('markdown preview enabled')
      }
      scheduleRefreshAll('likec4.markdownPreview enabled', {
        force: true,
        docs: [...new Set([...pendingDiscoveryDocs, ...docRefs.keys()])],
      })
      return
    }
    resetInflightSession(true)
    clearDeferredRefreshes()
    projectsError = null
    const hadTracked = docRefs.size > 0 || pendingDiscoveryDocs.size > 0
    docRefs.clear()
    pendingDiscoveryDocs.clear()
    if (hadTracked) {
      scheduler.refreshAll('likec4.markdownPreview disabled', { force: true })
    }
  }

  function resolve(docDir: UriLocation | undefined, explicit: string | undefined): ProjectResolution | 'pending' {
    if (projects === null) {
      if (serverUnavailable) {
        return { ok: false, message: SERVER_NOT_READY_MESSAGE }
      }
      if (projectsError) {
        return { ok: false, message: projectsError }
      }
      if (workspaceHasSources === false && !isActivated.value) {
        return { ok: false, message: 'No LikeC4 project found in this workspace.' }
      }
      return 'pending'
    }
    return resolveProject(docDir, explicit, projects)
  }

  function getSnapshot(project: ResolvedProject): ProjectSnapshot | undefined {
    const key = projectKey(project)
    const cached = snapshots.get(key)
    if (cached) {
      return cached
    }
    if (serverUnavailable) {
      return makeErrorSnapshot(SERVER_NOT_READY_MESSAGE)
    }
    if (inflightModels.get(key) !== serverEpoch) {
      void fetchProjectModel(project.id, 'initial load')
    }
    return undefined
  }

  function recordReferences(docKey: string, referenced: ReadonlyArray<ResolvedProject>): void {
    const prevRefs = docRefs.get(docKey)
    const nextRefs = new Set(referenced.map((p) => projectKey(p)))
    docRefs.set(docKey, nextRefs)
    pendingDiscoveryDocs.delete(docKey)
    const deferred = deferredDocRefreshes.get(docKey)
    if (deferred) {
      for (const k of deferred.projectKeys) {
        if (!nextRefs.has(k)) {
          deferred.projectKeys.delete(k)
        }
      }
      if (!deferred.all && deferred.projectKeys.size === 0) {
        deferredDocRefreshes.delete(docKey)
      }
    }
    if (prevRefs && prevRefs.size > 0) {
      const removed: string[] = []
      for (const key of prevRefs) {
        if (!nextRefs.has(key)) {
          removed.push(key)
        }
      }
      if (removed.length > 0) {
        pruneUnreferencedProjects(removed)
      }
    }
  }

  function clearDocument(docKey: string): void {
    pendingDiscoveryDocs.delete(docKey)
    pendingWildcardRefreshDocs.delete(docKey)
    deferredDocRefreshes.delete(docKey)
    const prevRefs = docRefs.get(docKey)
    if (!prevRefs) {
      return
    }
    docRefs.delete(docKey)
    if (prevRefs.size > 0) {
      pruneUnreferencedProjects(prevRefs)
    }
  }

  function markPendingDiscovery(docKey: string): void {
    pendingDiscoveryDocs.add(docKey)
  }

  function refreshAllPreviews(reason: string, options?: { force?: boolean }): void {
    if (!enabled && !options?.force) {
      return
    }
    scheduleRefreshAll(reason, {
      ...(options?.force !== undefined ? { force: options.force } : {}),
      docs: [...new Set([...pendingDiscoveryDocs, ...docRefs.keys()])],
    })
  }

  return {
    setWorkspaceHasSources,
    setEnabled,
    resolve,
    getSnapshot,
    recordReferences,
    clearDocument,
    markPendingDiscovery,
    beginRender: (_docKey?: string) => scheduler.beginRender(),
    endRender: (docKey?: string) => {
      scheduler.endRender()
      if (docKey) {
        if (!pendingDiscoveryDocs.has(docKey)) {
          pendingWildcardRefreshDocs.delete(docKey)
          deferredDocRefreshes.delete(docKey)
        }
      } else if (
        pendingDiscoveryDocs.size === 0
        && pendingWildcardRefreshDocs.size === 0
        && deferredDocRefreshes.size === 0
      ) {
        deferredUntrackedForceReason = null
      }
    },
    refreshAllPreviews,
  }
})
