// SPDX-License-Identifier: MIT

import { join } from 'node:path'
import { defineService, extensionContext } from 'reactive-vscode'
import { cleanCacheDir } from './cleanCacheDir'

/**
 * Directory with computed layouts, shared by the language server, the MCP server and the PNG export.
 * It belongs to the workspace, `undefined` if no folder is open.
 */
export const useCacheDir = defineService((): string | undefined => {
  const storageUri = extensionContext.value?.storageUri
  if (storageUri?.scheme !== 'file') {
    return undefined
  }
  const cacheDir = join(storageUri.fsPath, 'layouts')
  void cleanCacheDir(cacheDir)
  return cacheDir
})
