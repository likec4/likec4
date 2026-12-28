// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { LikeC4ViewModel } from '@likec4/core/model'
import type { DeploymentFqn, Fqn, NodeId, RelationId } from '@likec4/core/types'
import { css } from '@likec4/styles/css'
import { ActionIcon, FocusTrap, Group, ScrollAreaAutosize, Stack } from '@mantine/core'
import { useCallbackRef, useWindowEvent } from '@mantine/hooks'
import { IconX } from '@tabler/icons-react'
import * as m from 'motion/react-m'
import { useEffect } from 'react'
import { useLikeC4Model } from '../../hooks/useLikeC4Model'
import { useSearchContext } from '../SearchContext'
import * as styles from './styles.css'
import { ViewButton } from './ViewsColum'

/** A live update can remove the picked item from the model while the dialog is open. */
function useClosePickViewWhenRemoved(isRemoved: boolean) {
  const { closePickView } = useSearchContext()
  useEffect(() => {
    if (isRemoved) {
      closePickView()
    }
  }, [isRemoved, closePickView])
}

export function PickView({
  elementFqn,
}: {
  elementFqn: Fqn
}) {
  const element = useLikeC4Model().findElement(elementFqn)
  useClosePickViewWhenRemoved(!element)
  if (!element) {
    return null
  }

  const scoped = [] as LikeC4ViewModel[]
  const others = [] as LikeC4ViewModel[]

  for (const view of element.views()) {
    if (view.viewOf === element) {
      scoped.push(view)
    } else {
      others.push(view)
    }
  }

  return (
    <PickViewDialog
      focusOnElement={elementFqn}
      groups={[
        { title: 'scoped views of the element', views: scoped },
        { title: 'views including this element', views: others },
      ]}
    />
  )
}

export function PickDeploymentView({
  deploymentFqn,
}: {
  deploymentFqn: DeploymentFqn
}) {
  const deploymentNode = useLikeC4Model().deployment.findElement(deploymentFqn)
  useClosePickViewWhenRemoved(!deploymentNode)
  if (!deploymentNode) {
    return null
  }

  return (
    <PickViewDialog
      focusOnNode={deploymentFqn as string as NodeId}
      groups={[
        { title: 'views including this deployment node', views: [...deploymentNode.views()] },
      ]}
    />
  )
}

export function PickRelationshipView({
  relationId,
}: {
  relationId: RelationId
}) {
  const relationship = useLikeC4Model().findRelationship(relationId, 'model')
  useClosePickViewWhenRemoved(!relationship)
  if (!relationship) {
    return null
  }

  return (
    <PickViewDialog
      groups={[
        { title: 'views including this relationship', views: [...relationship.views()] },
      ]}
    />
  )
}

function PickViewDialog({
  groups,
  focusOnElement,
  focusOnNode,
}: {
  groups: ReadonlyArray<{ title: string; views: ReadonlyArray<LikeC4ViewModel> }>
  focusOnElement?: Fqn | undefined
  focusOnNode?: NodeId | undefined
}) {
  const ctx = useSearchContext()
  const currentViewId = ctx.currentViewId ?? ''
  const autofocusGroup = groups.findIndex(group => group.views.length > 0)

  const closePickView = () => {
    ctx.closePickView()
  }

  useWindowEvent(
    'keydown',
    useCallbackRef((event) => {
      try {
        if (event.key === 'Escape') {
          event.stopPropagation()
          event.preventDefault()
          closePickView()
        }
      } catch (e) {
        console.warn(e)
      }
    }),
    {
      capture: true,
    },
  )

  return (
    <>
      <m.div
        key="pickview-backdrop"
        className={styles.pickviewBackdrop}
        onClick={e => {
          e.stopPropagation()
          closePickView()
        }}></m.div>
      <FocusTrap>
        <m.div
          key="pickview"
          initial={{
            opacity: 0,
            scale: 0.95,
            originY: 0,
            translateX: '-50%',
            translateY: -20,
          }}
          animate={{
            opacity: 1,
            scale: 1,
            translateY: 0,
          }}
          exit={{
            opacity: 0,
            scale: 0.98,
            translateY: -20,
            transition: {
              duration: 0.1,
            },
          }}
          className={styles.pickview}
          data-likec4-search-views>
          <Group px="sm" py="md" justify="space-between">
            <h2 className={css({ textStyle: 'pageTitle', lineHeight: '1', margin: '0' })}>Select view</h2>
            <ActionIcon
              size={'md'}
              variant="default"
              onClick={(e) => {
                e.stopPropagation()
                closePickView()
              }}>
              <IconX />
            </ActionIcon>
          </Group>
          <ScrollAreaAutosize mah={'calc(100vh - 110px)'} type="never">
            {groups.map((group, groupIndex) =>
              group.views.length > 0 && (
                <Stack key={group.title} gap={'sm'} px={'sm'} className={styles.pickviewGroup}>
                  <h3 className={css({ textStyle: 'caption', fontWeight: 'medium', margin: '0' })}>{group.title}</h3>
                  {group.views.map((view, i) => (
                    <ViewButton
                      key={view.id}
                      view={view}
                      currentViewId={currentViewId}
                      search={''}
                      loop
                      {...focusOnElement && { focusOnElement }}
                      {...focusOnNode && { focusOnNode }}
                      mod={{
                        autofocus: groupIndex === autofocusGroup && i === 0,
                      }}
                      navigateTo={ctx.navigateTo}
                    />
                  ))}
                </Stack>
              )
            )}
          </ScrollAreaAutosize>
        </m.div>
      </FocusTrap>
    </>
  )
}
