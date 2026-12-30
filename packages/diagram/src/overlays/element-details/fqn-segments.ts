import { ancestorsFqn, nameFromFqn } from '@likec4/core'

/**
 * Segments of an FQN, each with the path from the root to it.
 * `cloud.backend.api` → `cloud` (cloud), `backend` (cloud.backend), `api` (cloud.backend.api)
 */
export function fqnPathSegments<T extends string>(fqn: T): Array<{ name: string; path: T }> {
  return [...ancestorsFqn(fqn).toReversed(), fqn].map(path => ({ name: nameFromFqn(path), path }))
}
