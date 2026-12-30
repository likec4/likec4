// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { RelationshipsBrowserSnapshot } from './actor'
import { type Fqn, ancestorsFqn } from '@likec4/core'
import {
  ActionIcon,
  Box,
  Button,
  Group,
  Popover,
  PopoverDropdown,
  PopoverTarget,
  ScrollAreaAutosize,
  SegmentedControl,
  Text,
  Tooltip,
  Tree,
  useTree,
} from '@mantine/core'
import { IconChevronRight, IconSelector } from '@tabler/icons-react'
import { memo, useEffect, useRef, useState } from 'react'
import { useDiagramEventHandlers } from '../../context/DiagramEventHandlers'
import { useCloseOnEscape } from '../../hooks/useCloseOnEscape'
import { useLikeC4ElementsTree } from '../../hooks/useLikeC4ElementsTree'
import { useLikeC4Model } from '../../hooks/useLikeC4Model'
import { useRelationshipsBrowser, useRelationshipsBrowserState } from './hooks'
import * as classes from './SelectElement.css'

const selector2 = (state: RelationshipsBrowserSnapshot) => {
  const subjectExistsInScope = state.context.layouted?.subjectExistsInScope ?? false
  return ({
    subjectId: state.context.subject,
    viewId: state.context.viewId,
    scope: state.context.scope,
    subjectExistsInScope,
    enableSelectSubject: state.context.enableSelectSubject,
    enableChangeScope: state.context.enableChangeScope,
  })
}

export const SelectElement = memo(() => {
  const browser = useRelationshipsBrowser()
  const { onRelationshipBrowserScopeChange } = useDiagramEventHandlers()
  const {
    subjectId,
    viewId,
    scope,
    subjectExistsInScope,
    enableSelectSubject,
    enableChangeScope,
  } = useRelationshipsBrowserState(selector2)

  // Controlled: the focus stays on the button, and Mantine closes the dropdown on Escape only from inside
  const [opened, setOpened] = useState(false)
  useCloseOnEscape(opened, () => setOpened(false))

  const root = useRef<HTMLDivElement>(null)
  const viewport = useRef<HTMLDivElement>(null)
  const model = useLikeC4Model()
  const subject = model.findElement(subjectId)
  const data = useLikeC4ElementsTree(scope === 'view' && viewId ? viewId : undefined)
  const tree = useTree({
    multiple: false,
  })

  useEffect(() => {
    ancestorsFqn(subjectId).reverse().forEach(id => {
      tree.expand(id)
    })
    tree.select(subjectId)
  }, [subjectId])

  return (
    <Group ref={root} gap={'xs'} pos={'relative'}>
      {enableSelectSubject && (
        <Group gap={4} wrap="nowrap">
          <Box
            fz={'xs'}
            fw={'500'}
            style={{ whiteSpace: 'nowrap', userSelect: 'none' }}>
            Relationships of
          </Box>
          <Box pos={'relative'}>
            <Popover
              opened={opened}
              onChange={setOpened}
              position="bottom-start"
              shadow="md"
              keepMounted={false}
              withinPortal={false}
              closeOnClickOutside
              clickOutsideEvents={['pointerdown', 'mousedown', 'click']}
              offset={4}
              onOpen={() => {
                setTimeout(() => {
                  const item = viewport.current?.querySelector(`[data-value="${subjectId}"]`)
                  item?.scrollIntoView({ behavior: 'instant', block: 'nearest' })
                }, 100)
              }}
            >
              <PopoverTarget>
                <Button
                  size="xs"
                  variant="default"
                  maw={250}
                  rightSection={<IconSelector size={16} />}
                  onClick={() => setOpened(o => !o)}
                >
                  <Text fz={'xs'} fw={'500'} truncate>
                    {subject?.title ?? '???'}
                  </Text>
                </Button>
              </PopoverTarget>
              <PopoverDropdown p={0} miw={250} maw={400}>
                <ScrollAreaAutosize scrollbars="y" type="never" viewportRef={viewport} className={classes.scrollArea}>
                  <Tree
                    allowRangeSelection={false}
                    selectOnClick={false}
                    tree={tree}
                    data={data}
                    classNames={classes}
                    levelOffset={8}
                    styles={{
                      root: {
                        maxWidth: 400,
                        overflow: 'hidden',
                      },
                      label: {
                        paddingTop: 5,
                        paddingBottom: 6,
                      },
                    }}
                    renderNode={({ node, selected, expanded, elementProps }) => (
                      <Group gap={2} wrap="nowrap" {...elementProps} py="3">
                        <ActionIcon
                          variant="subtle"
                          size={18}
                          className={classes.expandIcon}
                          style={{
                            visibility: node.hasChildren ? 'visible' : 'hidden',
                          }}>
                          <IconChevronRight
                            stroke={3.5}
                            style={{
                              transition: 'transform 150ms ease',
                              transform: `rotate(${expanded ? '90deg' : '0'})`,
                              width: '80%',
                            }} />
                        </ActionIcon>
                        <Box
                          flex={'1 1 100%'}
                          w={'100%'}
                          // gap={3}
                          onClick={e => {
                            e.stopPropagation()
                            tree.select(node.value)
                            tree.expand(node.value)
                            browser.navigateTo(node.value as Fqn)
                          }}>
                          <Text
                            fz="sm"
                            fw={selected ? '500' : '400'}
                            truncate="end">
                            {node.label}
                          </Text>
                        </Box>
                      </Group>
                    )}
                  />
                </ScrollAreaAutosize>
              </PopoverDropdown>
            </Popover>
          </Box>
        </Group>
      )}
      {enableChangeScope && (
        <Group gap={4} wrap="nowrap">
          {/* Show if only "select" is enabled  */}
          {enableSelectSubject && (
            <Box
              fz={'xs'}
              fw={'500'}
              {...!subjectExistsInScope && {
                className: classes.scopeMissing,
              }}
              style={{ whiteSpace: 'nowrap', userSelect: 'none' }}>
              Scope
            </Box>
          )}
          <div>
            <Tooltip
              classNames={{ tooltip: classes.warningTooltip }}
              label={
                <>
                  This element does not exist in the current view
                  {scope === 'view' && (
                    <>
                      <br />
                      {'Scope is set to global'}
                    </>
                  )}
                </>
              }
              position="bottom-start"
              disabled={subjectExistsInScope}
              portalProps={{
                target: root.current!,
              }}
            >
              <SegmentedControl
                flex={'1 0 auto'}
                size="xs"
                withItemsBorders={false}
                value={scope}
                styles={{
                  label: {
                    paddingLeft: 8,
                    paddingRight: 8,
                  },
                }}
                onChange={value => {
                  const nextScope = value as 'global' | 'view'
                  browser.changeScope(nextScope)
                  onRelationshipBrowserScopeChange?.(nextScope)
                }}
                data={[
                  { label: 'Global', value: 'global' },
                  {
                    label: <span>Current view</span>,
                    value: 'view',
                    disabled: !subjectExistsInScope,
                  },
                ]}
              />
            </Tooltip>
          </div>
        </Group>
      )}
    </Group>
  )
})
