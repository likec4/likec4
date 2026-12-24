// SPDX-License-Identifier: MIT
//
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.

import type { DeploymentFqn, Fqn, NodeId, RelationId, ViewId } from '@likec4/core/types'
import type { SearchActorRef, SearchActorSnapshot } from './searchActor'
import { useSelector } from '@xstate/react'
import { shallowEqual } from 'fast-equals'
import { type PropsWithChildren, useMemo } from 'react'
import { useCallbackRef } from '../hooks/useCallbackRef'
import { useCurrentViewId } from '../hooks/useCurrentView'
import { type SearchContextValue, normalizeSearch, SearchContext } from './SearchContext'

const selectSearchValue = (s: SearchActorSnapshot) => ({
  searchValue: s.context.searchValue,
  pickViewFor: s.context.pickViewFor,
  pickViewForDeployment: s.context.pickViewForDeployment,
  pickViewForRelationship: s.context.pickViewForRelationship,
  openedWithSearch: s.context.openedWithSearch,
})

export function XStateSearchAdapter({
  searchActorRef,
  children,
}: PropsWithChildren<{ searchActorRef: SearchActorRef }>) {
  const { searchValue, pickViewFor, pickViewForDeployment, pickViewForRelationship, openedWithSearch } = useSelector(
    searchActorRef,
    selectSearchValue,
    shallowEqual,
  )
  const currentViewId = useCurrentViewId()

  const setSearchValue = useCallbackRef((search: string) => {
    searchActorRef.send({ type: 'change.search', search })
  })

  const navigateTo = useCallbackRef((viewId: ViewId, focusOnElement?: Fqn, focusOnNode?: NodeId) => {
    searchActorRef.send({
      type: 'navigate.to',
      viewId,
      focusOnElement,
      focusOnNode,
    })
  })

  const openPickView = useCallbackRef((elementFqn: Fqn) => {
    searchActorRef.send({ type: 'pickview.open', elementFqn })
  })

  const openPickViewForDeployment = useCallbackRef((deploymentFqn: DeploymentFqn) => {
    searchActorRef.send({ type: 'pickview.open.deployment', deploymentFqn })
  })

  const openPickViewForRelationship = useCallbackRef((relationId: RelationId) => {
    searchActorRef.send({ type: 'pickview.open.relationship', relationId })
  })

  const closePickView = useCallbackRef(() => {
    searchActorRef.send({ type: 'pickview.close' })
  })

  const close = useCallbackRef(() => {
    searchActorRef.send({ type: 'close' })
  })

  const value = useMemo((): SearchContextValue => ({
    searchValue,
    setSearchValue,
    normalizedSearch: normalizeSearch(searchValue),
    navigateTo,
    openPickView,
    openPickViewForDeployment,
    openPickViewForRelationship,
    closePickView,
    pickViewFor,
    pickViewForDeployment,
    pickViewForRelationship,
    close,
    currentViewId,
    openedWithSearch,
  }), [
    searchValue,
    pickViewFor,
    pickViewForDeployment,
    pickViewForRelationship,
    currentViewId,
    openedWithSearch,
    // stable refs from useCallbackRef — listed for exhaustive-deps lint rule
    setSearchValue,
    navigateTo,
    openPickView,
    openPickViewForDeployment,
    openPickViewForRelationship,
    closePickView,
    close,
  ])

  return (
    <SearchContext value={value}>
      {children}
    </SearchContext>
  )
}
