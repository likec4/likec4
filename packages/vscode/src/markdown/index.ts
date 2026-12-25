import type { Rpc } from '../useRpc.ts'
import { commands, workspace } from 'vscode'
import { config } from '../config.ts'
import { useExtensionLogger } from '../useExtensionLogger.ts'
import { createPlugin } from './plugin.ts'

/** Keep the preview snapshot scoped to the lifetime of the open Markdown document. */
export function createMarkdownPreview(rpc: Rpc) {
  const { logger } = useExtensionLogger('markdown')
  return createPlugin({
    async fetchProjects() {
      logger.info('Markdown preview active, loading LikeC4 projects')
      try {
        return await rpc.fetchProjects()
      } catch (error) {
        logger.warn('Could not load Markdown preview projects', { error })
        throw error
      }
    },
    async fetchLayoutedModel(projectId) {
      try {
        const result = await rpc.fetchLayoutedModel(projectId)
        if (!result.model) logger.warn('Missing Markdown preview model', { projectId })
        return result
      } catch (error) {
        logger.warn('Could not load Markdown preview model', { projectId, error })
        throw error
      }
    },
  }, {
    enabled: () => config.markdownPreview.enabled === true,
    document: uri => workspace.textDocuments.find(doc => doc.uri.toString() === uri),
    refresh(reason) {
      if (reason === 'retry') {
        logger.info('Retrying Markdown preview refresh')
      }
      void commands.executeCommand('markdown.preview.refresh').then(undefined, error => {
        logger.warn('Could not refresh Markdown preview', { error })
      })
    },
  })
}
