// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

/**
 * Builds a shareable URL with the relationships parameter.
 * Handles both browser history routing and hash-based routing.
 * Preserves base paths when app is hosted under a sub-path.
 */
export function buildRelationshipUrl(subjectId: string, scope: 'global' | 'view'): string {
  const currentUrl = new URL(window.location.href)

  // Hash-based routing: /#/view/name or /base/path/index.html#/view/name
  if (currentUrl.hash.startsWith('#/')) {
    const hashUrl = new URL(currentUrl.hash.substring(1), currentUrl.origin)
    hashUrl.searchParams.set('relationships', subjectId)
    hashUrl.searchParams.set('relationshipsScope', scope)

    const cleanPath = hashUrl.pathname.replace(/\/$/, '')

    return `${currentUrl.origin}${currentUrl.pathname}${currentUrl.search}#${cleanPath}${hashUrl.search}`
  }

  // Standard browser history routing
  currentUrl.searchParams.set('relationships', subjectId)
  currentUrl.searchParams.set('relationshipsScope', scope)
  return currentUrl.href
}
