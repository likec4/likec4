import { URI } from 'vscode-uri'
import { LibIcons } from './generated/icons'

export const Scheme = 'likec4builtin'
export const Uri = `${Scheme}:///likec4/lib/icons.c4` as const

export { LibIcons as Content }

export function isLikeC4Builtin(uri: URI | { uri: URI } | string): boolean {
  if (typeof uri === 'string') {
    // `URI.toString()` leaves one slash after the scheme, so the slashes are not checked
    return uri.startsWith(`${Scheme}:`)
  }
  const u = 'uri' in uri ? uri.uri : uri
  return u.scheme === Scheme
}

export function isNotLikeC4Builtin(uri: URI | { uri: URI } | string): boolean {
  return !isLikeC4Builtin(uri)
}

const ProjectManifests = '/likec4/projects/'

/**
 * URI of the document that stands for a project among the documents: it declares the project
 * and the names the project gave to its dependencies, see `ProjectManifest` in the grammar.
 *
 * The document exists in memory only and is built-in, like the icons: it is indexed, so the project name
 * of an import can refer to it, but it is not validated and is not a document of any project.
 */
export function projectManifestUri(projectId: string): URI {
  return URI.from({ scheme: Scheme, path: `${ProjectManifests}${projectId}.c4` })
}

export function isProjectManifest(uri: URI): boolean {
  return uri.scheme === Scheme && uri.path.startsWith(ProjectManifests)
}

/**
 * The text of the document at {@link projectManifestUri}
 */
export function projectManifestText(projectId: string, dependencies: ReadonlyArray<string>): string {
  return [
    `likec4project ${JSON.stringify(projectId)} {`,
    ...dependencies.map(name => `  ${JSON.stringify(name)}`),
    `}`,
    '',
  ].join('\n')
}
