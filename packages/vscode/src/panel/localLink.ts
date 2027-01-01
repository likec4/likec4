/**
 * Validation for links to local workspace files opened from the diagram preview.
 */

export type LocalLinkUri = {
  scheme: string
  authority: string
  path: string
  query?: string
  fragment?: string
}

export type LineSelection = {
  /** Zero-based first line */
  startLine: number
  /** Zero-based last line, inclusive */
  endLine: number
}

export type LocalLinkTarget = {
  /** Target URI without query and fragment */
  uri: LocalLinkUri
  selection: LineSelection | null
}

export type LocalLinkFailure = 'not-local' | 'outside-workspace' | 'not-found'

export type LocalLinkResult =
  | { ok: true; target: LocalLinkTarget }
  | { ok: false; reason: LocalLinkFailure }

const lineRange = /^#?L(\d+)(?:-L(\d+))?$/

/**
 * Converts a link fragment like `#L10-L30` or `#L10` to a zero-based line selection.
 * Returns null for any other fragment.
 */
export function parseLineSelection(fragment: string | undefined): LineSelection | null {
  if (!fragment) {
    return null
  }
  const match = lineRange.exec(fragment)
  if (!match) {
    return null
  }
  const start = Number(match[1])
  const end = match[2] ? Number(match[2]) : start
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 1 || end < start) {
    return null
  }
  return {
    startLine: start - 1,
    endLine: end - 1,
  }
}

const windowsDrivePath = /^\/?[a-zA-Z]:([\\/]|$)/

function usesWindowsPaths(...uris: LocalLinkUri[]): boolean {
  return uris.some(uri => {
    if (uri.scheme.toLowerCase() !== 'file') {
      return false
    }
    const authority = uri.authority.toLowerCase()
    return windowsDrivePath.test(uri.path) || (authority !== '' && authority !== 'localhost')
  })
}

function normalizePath(path: string, windows: boolean): string {
  const segments: string[] = []
  for (const segment of (windows ? path.replaceAll('\\', '/') : path).split('/')) {
    if (!segment || segment === '.') {
      continue
    }
    if (segment === '..') {
      segments.pop()
      continue
    }
    segments.push(segment)
  }
  return '/' + segments.join('/')
}

function isInsideFolder(target: LocalLinkUri, folder: LocalLinkUri, windows: boolean): boolean {
  if (target.scheme.toLowerCase() !== folder.scheme.toLowerCase()) {
    return false
  }
  if (target.authority.toLowerCase() !== folder.authority.toLowerCase()) {
    return false
  }
  let targetPath = normalizePath(target.path, windows)
  let folderPath = normalizePath(folder.path, windows)
  if (windows) {
    targetPath = targetPath.toLowerCase()
    folderPath = folderPath.toLowerCase()
  }
  return folderPath === '/'
    ? targetPath.startsWith('/')
    : targetPath === folderPath || targetPath.startsWith(folderPath + '/')
}

export function isLocalLink(link: LocalLinkUri): boolean {
  const scheme = link.scheme.toLowerCase()
  return scheme !== '' && scheme !== 'http' && scheme !== 'https'
}

/**
 * Checks that a resolved link points inside a workspace folder and extracts
 * its line selection.
 */
export function resolveLocalLinkTarget(
  link: LocalLinkUri,
  workspaceFolders: readonly LocalLinkUri[],
): { ok: true; target: LocalLinkTarget } | { ok: false; reason: 'not-local' | 'outside-workspace' } {
  if (!isLocalLink(link)) {
    return { ok: false, reason: 'not-local' }
  }
  const folder = workspaceFolders.find(folder => isInsideFolder(link, folder, usesWindowsPaths(link, folder)))
  if (!folder) {
    return { ok: false, reason: 'outside-workspace' }
  }
  return {
    ok: true,
    target: {
      uri: {
        scheme: link.scheme,
        authority: link.authority,
        path: normalizePath(link.path, usesWindowsPaths(link, folder)),
      },
      selection: parseLineSelection(link.fragment),
    },
  }
}

export async function prepareLocalLink(
  link: LocalLinkUri,
  workspaceFolders: readonly LocalLinkUri[],
  exists: (uri: LocalLinkUri) => Promise<boolean>,
): Promise<LocalLinkResult> {
  const resolved = resolveLocalLinkTarget(link, workspaceFolders)
  if (!resolved.ok) {
    return resolved
  }
  if (!await exists(resolved.target.uri)) {
    return { ok: false, reason: 'not-found' }
  }
  return resolved
}
