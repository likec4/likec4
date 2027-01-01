// SPDX-License-Identifier: MIT

/**
 * Passes the directory with the shared layouts to a process started by the extension:
 * the language server, the MCP server and the CLI read this variable.
 */
export function cacheDirEnv(cacheDir: string | undefined): Record<string, string> {
  return cacheDir ? { LIKEC4_CACHE_DIR: cacheDir } : {}
}
