import { loggable, wrapError } from '@likec4/log'
import {
  extensionContext,
  toValue,
} from 'reactive-vscode'
import * as vscode from 'vscode'
import { commands } from '../meta'
import { useExtensionLogger } from '../useExtensionLogger'
import { useMessenger } from '../useMessenger'
import { useRpc } from '../useRpc'
import { performanceMark, showEditorNextToPreview } from '../utils'
import { type BootstrapIconResult, createBootstrapIconLoader } from './bootstrapIcon'
import { type LocalLinkUri, prepareLocalLink } from './localLink'
import { useDiagramPanel } from './useDiagramPanel'

export function activateMessenger() {
  const rpc = useRpc()
  const messenger = useMessenger()
  const preview = useDiagramPanel()

  const { logger, output } = useExtensionLogger('messenger')
  const storageUri = extensionContext.value?.globalStorageUri
  const loadBootstrapIcon = storageUri
    ? createBootstrapIconLoader(storageUri)
    : async (): Promise<BootstrapIconResult> => ({ base64data: null })

  logger.debug('activating messenger <-> preview panel')

  messenger.handleFetchComputedModel(async ({ projectId }) => {
    const t0 = performanceMark()
    const req = 'fetchComputedModel'
    try {
      const { model } = await rpc.fetchComputedModel(projectId)
      if (model) {
        logger.debug(`{req} of {projectId} in ${t0.pretty}`, { req, projectId })
      } else {
        logger.warn(`No data returned in request {req} for {projectId} in ${t0.pretty}`, {
          req,
          projectId,
        })
      }
      return {
        model,
        error: null,
      }
    } catch (err) {
      logger.warn(`{req} of {projectId} failed after ${t0.pretty}`, {
        req,
        projectId,
        err,
      })
      const error = loggable(err)
      output.show(true)
      return {
        model: null,
        error,
      }
    }
  })

  messenger.handleFetchLayoutedView(async (params) => {
    const t0 = performanceMark()
    const req = 'layoutView'
    const { viewId, layoutType = 'manual' } = params
    try {
      const projectId = params.projectId ?? toValue(preview.projectId) ?? 'default'
      const result = await rpc.layoutView({ viewId, projectId, layoutType })
      if (!result) {
        logger.warn(
          `no view {viewId} found (or layout failed) in {projectId} ${t0.pretty}`,
          { viewId, projectId },
        )
        return {
          view: null,
          error: `View "${viewId}" not found (or layout failed) in project "${projectId}"`,
        }
      }
      let view = result.diagram
      logger.debug(
        `{req} of {viewId} in {projectId} (requested: {layoutType}, actual: {viewlayout}) in ${t0.pretty}`,
        { req, viewId, projectId, layoutType, viewlayout: view._layout },
      )

      return {
        view,
        error: null,
      }
    } catch (err) {
      logger.warn(`request {req} of {viewId} failed after ${t0.pretty}`, { req: 'layoutView', err, viewId })
      const error = loggable(err)
      output.show(true)
      return {
        view: null,
        error,
      }
    }
  })

  messenger.handleFetchProjectsOverview(async () => {
    const t0 = performanceMark()
    const req = 'fetchProjectsOverview'
    try {
      const result = await rpc.fetchProjectsOverview()
      logger.debug(`{req} in ${t0.pretty}`, { req })
      return result
    } catch (err) {
      logger.warn(`{req} failed after ${t0.pretty}`, { req, err })
      throw err // propagate to client
    }
  })

  messenger.onWebviewLocate(async (params) => {
    await vscode.commands.executeCommand(commands.locate, params)
  })

  messenger.onWebviewOpenExternalUrl(async ({ url }) => {
    try {
      const uri = vscode.Uri.parse(url, true)
      if (uri.scheme !== 'http' && uri.scheme !== 'https') {
        logger.warn('Rejected non-http(s) external URL', { url, scheme: uri.scheme })
        return
      }
      await vscode.env.openExternal(uri)
    } catch (err) {
      logger.warn('Failed to open external URL', { url, err })
    }
  })

  messenger.onWebviewOpenLocalLink(async ({ url, sourcePath, projectId }) => {
    const toParts = (uri: vscode.Uri): LocalLinkUri => ({
      scheme: uri.scheme,
      authority: uri.authority,
      path: uri.path,
      query: uri.query,
      fragment: uri.fragment,
    })
    const warn = (message: string) => {
      logger.warn(message, { url, sourcePath })
      void vscode.window.showWarningMessage(message)
    }

    let resolved: string | null
    try {
      resolved = await rpc.resolveLink({
        projectId: projectId ?? toValue(preview.projectId),
        sourcePath,
        url,
      })
    } catch (err) {
      logger.warn('Failed to resolve local link', { url, sourcePath, err })
      void vscode.window.showWarningMessage(`LikeC4: Cannot open link: ${url}`)
      return
    }
    if (!resolved) {
      warn(`LikeC4: Cannot open link: ${url}`)
      return
    }

    let parsed: vscode.Uri
    try {
      parsed = vscode.Uri.parse(resolved, true)
    } catch (err) {
      logger.warn('Failed to parse local link', { url, sourcePath, resolved, err })
      void vscode.window.showWarningMessage(`LikeC4: Cannot open link: ${url}`)
      return
    }

    const result = await prepareLocalLink(
      toParts(parsed),
      (vscode.workspace.workspaceFolders ?? []).map(folder => toParts(folder.uri)),
      async (uri) => {
        try {
          await vscode.workspace.fs.stat(vscode.Uri.from(uri))
          return true
        } catch {
          return false
        }
      },
    )

    if (!result.ok) {
      const requested = parsed.with({ query: '', fragment: '' })
      switch (result.reason) {
        case 'not-local':
          warn(`LikeC4: Cannot open link: ${url}`)
          return
        case 'outside-workspace':
          warn(`LikeC4: Cannot open link outside the workspace: ${url}`)
          return
        case 'not-found':
          warn(`LikeC4: Cannot open link: file not found: ${requested.fsPath || requested.path}`)
          return
      }
    }

    const targetUri = vscode.Uri.from(result.target.uri)
    const selection = result.target.selection
    const range = selection
      ? new vscode.Range(selection.startLine, 0, selection.endLine, Number.MAX_SAFE_INTEGER)
      : new vscode.Range(0, 0, 0, 0)
    try {
      await showEditorNextToPreview({
        previewColumn: toValue(preview.panelViewColumn),
        location: new vscode.Location(targetUri, range),
        preserveFocus: true,
        applySelection: selection !== null,
        reveal: selection !== null,
      })
    } catch (err) {
      logger.warn('Failed to open local link', { url, err })
      void vscode.window.showWarningMessage(`LikeC4: Cannot open link: ${targetUri.fsPath || targetUri.path}`)
    }
  })

  messenger.handleViewChange(async ({ projectId, viewId, change }) => {
    try {
      logger.debug`request ${change.op} of ${viewId} in project ${projectId}`
      const result = await rpc.changeView({ viewId, projectId, change })

      if (!result.success) {
        // direct output to bypass telemetry error
        output.error(result.error)
        output.show(true)
        return result
      }
      // For save-view-snapshot, we don't need to navigate
      if (change.op === 'reset-manual-layout' || change.op === 'save-view-snapshot') {
        return { success: true }
      }
      const location = result.location ?? null
      if (!location) {
        logger.warn(`rpc.changeView returned null`)
        return result
      }
      await showEditorNextToPreview({
        previewColumn: toValue(preview.panelViewColumn),
        location,
        preserveFocus: true,
      })
      await vscode.workspace.save(location.uri)
      return {
        success: true,
      }
    } catch (e) {
      // direct output to bypass telemetry error
      const error = loggable(wrapError(e, 'changeView failed:\n'))
      output.error(error)
      output.show(true)
      return {
        success: false,
        error,
      }
    }
  })

  messenger.handleReadLocalIcon(async (uri) => {
    const t0 = performanceMark()
    const req = 'readLocalIcon'
    try {
      // Convert file:// URI to vscode.Uri
      const fileUri = vscode.Uri.parse(uri)

      // Read the file using VSCode filesystem API
      const fileData = await vscode.workspace.fs.readFile(fileUri)

      // Convert to base64
      const base64data = Buffer.from(fileData).toString('base64')

      // Determine MIME type based on file extension
      const ext = fileUri.path.toLowerCase().split('.').pop()
      let mimeType = 'image/png' // default
      switch (ext) {
        case 'jpg':
        case 'jpeg':
          mimeType = 'image/jpeg'
          break
        case 'png':
          mimeType = 'image/png'
          break
        case 'gif':
          mimeType = 'image/gif'
          break
        case 'svg':
          mimeType = 'image/svg+xml'
          break
        case 'webp':
          mimeType = 'image/webp'
          break
      }

      const dataUri = `data:${mimeType};base64,${base64data}`

      logger.debug(`{req} of {uri} in ${t0.pretty}`, { req, uri })
      return { base64data: dataUri }
    } catch (err) {
      logger.warn(`{req} of {uri} failed after ${t0.pretty}`, { req, uri, err })
      // Return null for any errors (file not found, permission denied, etc.)
      return { base64data: null }
    }
  })

  messenger.handleReadBootstrapIcon(async (name) => {
    const result = await loadBootstrapIcon(name)
    if (!result.base64data) {
      logger.warn('readBootstrapIcon failed', { name })
    }
    return result
  })

  return messenger
}
