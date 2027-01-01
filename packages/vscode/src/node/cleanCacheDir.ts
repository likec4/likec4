// SPDX-License-Identifier: MIT

import { readdir, stat, unlink } from 'node:fs/promises'
import { join } from 'node:path'

const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000

/**
 * Removes the files written more than a week ago. Every change of a view adds a file, and nothing else removes
 * the outdated ones, nor the ones of the previous versions of the extension.
 * A layout that is still in use is computed again.
 * @returns Number of the removed files
 */
export async function cleanCacheDir(cacheDir: string, now = Date.now()): Promise<number> {
  let removed = 0
  // No directory until the first layout
  const entries = await readdir(cacheDir, { recursive: true, withFileTypes: true }).catch(() => [])
  // One by one, to not compete with the language server for the disk
  for (const entry of entries) {
    if (!entry.isFile()) {
      continue
    }
    const path = join(entry.parentPath, entry.name)
    try {
      const { mtimeMs } = await stat(path)
      if (now - mtimeMs > MAX_AGE_MS) {
        await unlink(path)
        removed++
      }
    } catch {
      // Removed by another process
    }
  }
  return removed
}
