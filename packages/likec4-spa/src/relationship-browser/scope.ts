// SPDX-License-Identifier: MIT
//
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.

import type { RelationshipBrowserScope } from 'likec4/vite-plugin/internal'
import type { Project } from 'likec4:projects'
import type { ReadableAtom } from 'nanostores'
import { DefaultWeakMap } from '@likec4/core'
import { useStore } from '@nanostores/react'
import { atom, computed, onMount } from 'nanostores'
import { useLikeC4ProjectContext } from '../context/safeCtx'

type RelationshipBrowserScopeStorage = Pick<Storage, 'getItem' | 'setItem'>

export function isRelationshipBrowserScope(value: unknown): value is RelationshipBrowserScope {
  return value === 'global' || value === 'view'
}

export function relationshipBrowserScopeStorageKey(projectId: string) {
  return `likec4.relationshipsBrowser.scope:${projectId}`
}

/**
 * Reads the relationship browser scope saved for one project.
 *
 * Storage is optional to keep server rendering and unavailable browser storage safe.
 */
export function readRelationshipBrowserScope(
  projectId: string,
  storage: RelationshipBrowserScopeStorage | undefined = browserLocalStorage(),
): RelationshipBrowserScope | undefined {
  if (!storage) return undefined

  try {
    const value = storage.getItem(relationshipBrowserScopeStorageKey(projectId))
    return isRelationshipBrowserScope(value) ? value : undefined
  } catch {
    return undefined
  }
}

/**
 * Saves a user-selected relationship browser scope for one project.
 */
export function saveRelationshipBrowserScope(
  projectId: string,
  scope: RelationshipBrowserScope,
  storage: RelationshipBrowserScopeStorage | undefined = browserLocalStorage(),
): boolean {
  if (!storage || !isRelationshipBrowserScope(scope)) return false

  try {
    storage.setItem(relationshipBrowserScopeStorageKey(projectId), scope)
    return true
  } catch {
    return false
  }
}

/**
 * Returns the saved project scope, or its configured default when no preference exists.
 *
 * Only calls to `setScope` save a value. Initial values and configuration updates do not.
 */
export function useRelationshipBrowserScope(): [RelationshipBrowserScope, (scope: RelationshipBrowserScope) => void] {
  const { $project } = useLikeC4ProjectContext()
  const scopeStore = scopeStoreCache.get($project)
  return [useStore(scopeStore.$relationshipBrowserScope), scopeStore.setScope]
}

function browserLocalStorage(): RelationshipBrowserScopeStorage | undefined {
  if (typeof window === 'undefined') return undefined

  try {
    return window.localStorage
  } catch {
    return undefined
  }
}

const scopeStoreCache = new DefaultWeakMap(($project: ReadableAtom<Project>) => {
  const $savedScope = atom<RelationshipBrowserScope | undefined>()

  onMount($savedScope, () => {
    $savedScope.set(readRelationshipBrowserScope($project.get().id))
  })

  const $relationshipBrowserScope = computed([$savedScope, $project], (savedScope, project) => {
    return savedScope ?? project.relationshipBrowserDefaultScope ?? 'view'
  })

  return {
    $relationshipBrowserScope,
    setScope: (scope: RelationshipBrowserScope) => {
      $savedScope.set(scope)
      saveRelationshipBrowserScope($project.get().id, scope)
    },
  }
})
