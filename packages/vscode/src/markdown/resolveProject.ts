import type { FetchProjects } from '@likec4/language-server/protocol'
import { ProjectId } from '@likec4/core/types'
import { posix } from 'pathe'
import { URI } from 'vscode-uri'

const URI_SCHEME_RE = /^[a-zA-Z](?:[a-zA-Z0-9+.-]+:|:(?=\/\/))/

export interface UriLocation {
  readonly scheme: string
  readonly authority: string
  /** Normalized POSIX path without trailing slash (except `'/'`). Windows drive letters are lowercased. */
  readonly path: string
}

export interface ResolvedProject {
  readonly id: ProjectId
  readonly name: string
  readonly folder: UriLocation
}

export type ProjectResolution =
  | { ok: true; project: ResolvedProject }
  | { ok: false; message: string }

function normalizePath(rawPath: string): string {
  const normalized = posix
    .normalize((rawPath || '/').replaceAll('\\', '/'))
    .replace(/^\/?([A-Za-z]):/, (_, drive: string) => `/${drive.toLowerCase()}:`)
  if (normalized.length > 1 && normalized.endsWith('/')) {
    return normalized.slice(0, -1)
  }
  return normalized
}

function parseStringUri(raw: string): URI {
  return URI_SCHEME_RE.test(raw) ? URI.parse(raw) : URI.file(raw)
}

function toUri(doc: unknown): URI | undefined {
  if (typeof doc === 'string') {
    return parseStringUri(doc)
  }
  if (!doc || typeof doc !== 'object') {
    return undefined
  }
  if (URI.isUri(doc)) {
    return doc
  }
  const candidate = doc as {
    scheme?: unknown
    authority?: unknown
    path?: unknown
    query?: unknown
    fragment?: unknown
    fsPath?: unknown
  }
  if (typeof candidate.scheme === 'string' && typeof candidate.path === 'string') {
    return URI.from({
      scheme: candidate.scheme,
      authority: typeof candidate.authority === 'string' ? candidate.authority : '',
      path: candidate.path,
      query: typeof candidate.query === 'string' ? candidate.query : '',
      fragment: typeof candidate.fragment === 'string' ? candidate.fragment : '',
    })
  }
  if (typeof candidate.fsPath === 'string' && candidate.fsPath.length > 0) {
    return URI.file(candidate.fsPath)
  }
  return undefined
}

export function normalizeUri(raw: string | URI): UriLocation {
  const uri = typeof raw === 'string' ? parseStringUri(raw) : raw
  return {
    scheme: uri.scheme.toLowerCase(),
    authority: uri.authority.toLowerCase(),
    path: normalizePath(uri.path),
  }
}

/**
 * Extracts a URI string for a document value passed via markdown-it `env.currentDocument`.
 */
export function documentUriOf(doc: unknown): string | undefined {
  return toUri(doc)?.toString()
}

/**
 * Extracts the parent directory location of a markdown document from `env.currentDocument`.
 */
export function documentDirOf(doc: unknown): UriLocation | undefined {
  const uri = toUri(doc)
  if (!uri) {
    return undefined
  }
  const loc = normalizeUri(uri)
  return {
    scheme: loc.scheme,
    authority: loc.authority,
    path: normalizePath(posix.dirname(loc.path)),
  }
}

/**
 * Returns true when `dir` equals `folder` or lies inside it within the same URI scheme/authority.
 */
export function isWithinLocation(dir: UriLocation, folder: UriLocation): boolean {
  if (dir.scheme !== folder.scheme || dir.authority !== folder.authority) {
    return false
  }
  if (dir.path === folder.path) {
    return true
  }
  const prefix = folder.path === '/' ? '/' : `${folder.path}/`
  return dir.path.startsWith(prefix)
}

/**
 * Converts the `FetchProjects` LSP response map into normalized, deterministically sorted `ResolvedProject` records.
 */
export function fromRpcProjects(projects: FetchProjects.Res['projects']): ResolvedProject[] {
  return Object.entries(projects)
    .map(([id, info]) => ({
      id: ProjectId(id),
      name: info.config.name || id,
      folder: normalizeUri(info.folder),
    }))
    .sort((a, b) => b.folder.path.length - a.folder.path.length || a.id.localeCompare(b.id))
}

/**
 * Resolves which LikeC4 project a `likec4-view` block belongs to:
 * 1. Explicit `project=<name>` (matches `name` or `id`; nearest ancestor breaks ties).
 * 2. Nearest explicit project folder containing the Markdown document.
 * 3. `'default'` project containing the Markdown document.
 * 4. Single-project workspace fallback (supports root READMEs and `untitled:` docs).
 */
export function resolveProject(
  docDir: UriLocation | undefined,
  explicit: string | undefined,
  projects: ReadonlyArray<ResolvedProject>,
): ProjectResolution {
  if (explicit) {
    const matches = projects.filter((p) => p.name === explicit || p.id === explicit)
    if (matches.length === 0) {
      return { ok: false, message: `LikeC4 project "${explicit}" not found.` }
    }
    const near = docDir ? matches.find(p => isWithinLocation(docDir, p.folder)) : undefined
    return { ok: true, project: near ?? matches[0]! }
  }

  if (docDir) {
    const matches = projects.filter(p => isWithinLocation(docDir, p.folder))
    const nearest = matches.find(p => p.id !== 'default') ?? matches[0]
    if (nearest) {
      return { ok: true, project: nearest }
    }
  }

  if (projects.length === 1) {
    return { ok: true, project: projects[0]! }
  }

  if (projects.length > 1) {
    return {
      ok: false,
      message: 'Multiple LikeC4 projects exist; specify project=<name> on this likec4-view block.',
    }
  }

  return { ok: false, message: 'No LikeC4 project found for this Markdown file.' }
}
