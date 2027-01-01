// SPDX-License-Identifier: MIT

import { join } from 'node:path'
import { defineService, extensionContext } from 'reactive-vscode'
import { useExtensionLogger } from '../useExtensionLogger'
import { cleanCacheDir } from './cleanCacheDir'

/**
 * Directory with computed layouts, shared by the language server, the MCP server and the PNG export.
 * It belongs to the workspace, `undefined` if no folder is open.
 */
export const useCacheDir = defineService((): string | undefined => {
  const storageUri = extensionContext.value?.storageUri
  const { logger } = useExtensionLogger('cache')
  if (storageUri?.scheme !== 'file') {
    logger.info('no folder is open, layouts are kept in memory')
    return undefined
  }
  const cacheDir = join(storageUri.fsPath, 'layouts')
  logger.info(`layouts are kept in ${cacheDir}`)
  void cleanCacheDir(cacheDir).then(removed => {
    if (removed > 0) {
      logger.info(`removed ${removed} outdated layouts`)
    }
  })
  return cacheDir
})
