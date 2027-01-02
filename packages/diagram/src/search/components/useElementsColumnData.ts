// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { LikeC4Model } from '@likec4/core/model'
import type { DeploymentFqn, ElementShape, Fqn, NonEmptyArray, ViewId } from '@likec4/core/types'
import type { TreeNodeData } from '@mantine/core'
import { isDeploymentNodeModel } from '@likec4/core/model'
import { ifilter } from '@likec4/core/utils'
import { useMemo } from 'react'
import { filter, hasAtLeast, only } from 'remeda'
import { useLikeC4Model } from '../../hooks/useLikeC4Model'
import { createFuzzySearch } from '../fuzzy'
import { useNormalizedSearch } from '../hooks'
import { matchesMetadataSearch, METADATA_SEARCH_PREFIX } from '../metadata-search'

type SearchableElement = LikeC4Model.Element | LikeC4Model.DeploymentNode

type TreeNodeKey = string

/** A model element and a deployment node may have the same id */
const treeNodeKey = (element: SearchableElement): TreeNodeKey =>
  isDeploymentNodeModel(element) ? `deployment:${element.id}` : element.id

export interface LikeC4ModelTreeNodeData extends TreeNodeData {
  label: string
  value: TreeNodeKey
  parent: TreeNodeKey | null
  element: {
    id: Fqn | DeploymentFqn
    isDeployment: boolean
    name: string
    kind: string
    icon: string | null
    shape: ElementShape
    title: string
    summary: string
    tags: string[]
    viewsCount: number
    navigateTo: ViewId | null
    metadata: LikeC4Model.Element['metadata']
  }
  children: LikeC4ModelTreeNodeData[]
  hasChildren: boolean
}

const notImported = (element: LikeC4Model.Element) => !element.imported

/** Deployed instances are left out, the search finds their model elements */
function searchableChildren(element: SearchableElement): SearchableElement[] {
  return isDeploymentNodeModel(element)
    ? [...element.children()].filter(isDeploymentNodeModel)
    : [...element.children()].filter(notImported)
}

function buildElementsTree(model: LikeC4Model) {
  const empty: LikeC4ModelTreeNodeData[] = []
  const allNodes: LikeC4ModelTreeNodeData[] = []
  const index = new Map<TreeNodeKey, LikeC4ModelTreeNodeData>()
  function buildNode(element: SearchableElement): LikeC4ModelTreeNodeData {
    const views = [...element.views()]
    const nd: LikeC4ModelTreeNodeData = {
      label: element.title || element.id,
      value: treeNodeKey(element),
      parent: element.parent && treeNodeKey(element.parent),
      element: {
        id: element.id,
        isDeployment: isDeploymentNodeModel(element),
        name: element.name,
        kind: element.kind,
        icon: element.icon,
        shape: element.shape,
        title: element.title,
        summary: element.summary.nonEmpty ? element.summary.text : '',
        tags: [...element.tags],
        viewsCount: views.length,
        navigateTo: only(views)?.id ?? null,
        metadata: structuredClone(element.metadata),
      },
      children: [],
      hasChildren: false,
    }
    index.set(nd.value, nd)
    allNodes.push(nd)

    const children = searchableChildren(element).map(buildNode)
    nd.children = children
    nd.hasChildren = children.length > 0

    return nd
  }

  const treeData = [
    ...ifilter(model.roots(), notImported),
    ...model.deployment.roots(),
  ].map(buildNode)

  const lookup = (key: TreeNodeKey) => index.get(key)!

  return {
    treeData,
    allNodes,
    lookup,
    /**
     * Filter the tree data to only include the visible elements (and their parents)
     * @param visibleElements - The visible elements
     * @returns The filtered tree data and lookup function
     */
    filterTree: (visibleElements: LikeC4ModelTreeNodeData[]) => {
      if (visibleElements.length === 0) {
        return { treeData: empty, lookup, expanded: null }
      }
      if (visibleElements === allNodes) {
        // unfiltered tree opens every node with children
        return {
          treeData,
          lookup,
          expanded: allNodes.filter(node => node.children.length > 0).map(node => node.value),
        }
      }
      const parents = new Set<TreeNodeKey>()
      const newTree = new Map<TreeNodeKey, LikeC4ModelTreeNodeData>()
      const roots: LikeC4ModelTreeNodeData[] = []
      function buildNode(node: LikeC4ModelTreeNodeData): LikeC4ModelTreeNodeData {
        if (newTree.has(node.value)) {
          return newTree.get(node.value)!
        }
        const nd: LikeC4ModelTreeNodeData = {
          ...node,
          children: [],
          hasChildren: false,
        }
        if (node.parent) {
          const parent = buildNode(index.get(node.parent)!)
          parents.add(node.parent)
          parent.children.push(nd)
          parent.hasChildren = true
        } else {
          roots.push(nd)
        }
        newTree.set(nd.value, nd)
        return nd
      }

      for (const node of visibleElements) {
        buildNode(node)
      }
      return {
        treeData: roots,
        expanded: Array.from(parents),
        lookup: (key: TreeNodeKey) => newTree.get(key)!,
      }
    },
  }
}

/**
 * Search over model elements and deployment nodes.
 * Takes a normalized search (see `normalizeSearch`) and returns the tree of found elements with their parents.
 */
export function createElementsSearch(model: LikeC4Model) {
  const { allNodes, filterTree } = buildElementsTree(model)

  const fuzzy = createFuzzySearch(allNodes, [
    { name: 'name', getFn: ({ element }) => element.name },
    { name: 'title', getFn: ({ element }) => element.title },
    { name: 'id', getFn: ({ element }) => element.id },
    { name: 'summary', getFn: ({ element }) => element.summary },
  ])

  return (search: string) => {
    const searchTerms = search.split('.')
    let elements: LikeC4ModelTreeNodeData[]
    if (search === '' || search === 'kind:') {
      elements = allNodes
    } else if (search.startsWith('kind:')) {
      const searchKind = search.slice(5)
      elements = filter(allNodes, ({ element }) => {
        return element.kind.toLocaleLowerCase()[searchKind.length > 4 ? 'startsWith' : 'includes'](searchKind)
      })
    } else if (search.startsWith('#')) {
      const searchTag = search.slice(1)
      elements = filter(allNodes, ({ element }) => {
        return element.tags.some((tag) => tag.toLocaleLowerCase().includes(searchTag))
      })
    } else if (search.startsWith(METADATA_SEARCH_PREFIX)) {
      elements = filter(allNodes, ({ element }) => matchesMetadataSearch(element.metadata, search))
    } else if (hasAtLeast(searchTerms, 2)) {
      const satisfies = ({ element }: LikeC4ModelTreeNodeData) => {
        const fqnParts = element.id.toLocaleLowerCase().split('.')
        if (fqnParts.length < searchTerms.length) {
          return false
        }
        let lastMatchIndex = 0
        for (let i = 0; i < fqnParts.length; i++) {
          if (fqnParts[i]!.includes(searchTerms[lastMatchIndex]!)) {
            lastMatchIndex++
            // All terms matched
            if (lastMatchIndex === searchTerms.length) {
              return true
            }
            continue
          }
        }
        return false
      }
      elements = filter(allNodes, satisfies)
    } else {
      elements = fuzzy(search)
    }
    return {
      ...filterTree(elements),
      searchTerms: hasAtLeast(searchTerms, 1) ? searchTerms : [search] as NonEmptyArray<string>,
    }
  }
}

export function useElementsColumnData() {
  const model = useLikeC4Model()
  const searchElements = useMemo(() => createElementsSearch(model), [model])
  const search = useNormalizedSearch()

  return useMemo(() => searchElements(search), [searchElements, search])
}
export type ElementsColumnData = ReturnType<typeof useElementsColumnData>
