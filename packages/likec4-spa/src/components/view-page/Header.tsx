// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import { css, cx } from '@likec4/styles/css'
import { button } from '@likec4/styles/recipes'
import { useDisclosure } from '@mantine/hooks'
import { useStore } from '@nanostores/react'
import { IconChevronDown, IconShare } from '@tabler/icons-react'
import {
  Link,
  useMatches,
  useParams,
  useRouteContext,
} from '@tanstack/react-router'
import { tryNext } from 'likec4:app-config'
import { AnimatePresence } from 'motion/react'
import { memo } from 'react'
import { ColorSchemeToggle } from '../ColorSchemeToggle'
import { NavigationPanel } from '../NavigationPanel'
import { TryNextLink } from '../TryNextLink'
import { ExportMenu } from './ExportMenu'
import { SelectProject } from './SelectProject'
import { ShareModal } from './ShareModal'
import { useHeaderVisible } from './state'

const iconClass = css({
  boxSize: 'icon.sm',
})

const chevronClass = css({
  boxSize: 'icon.sm',
  color: 'text.dimmed',
})

const separatorClass = css({
  hideBelow: 'md',
  alignSelf: 'stretch',
  marginBlock: '0.5',
  borderInlineStart: 'default',
})

const menuTargetClass = cx(
  button({ size: 'md' }),
  css({
    hideBelow: 'md',
  }),
)

export const Header = memo(() => {
  const { $projects } = useRouteContext({ from: '__root__' })
  const projects = useStore($projects)
  const isReactDiagramRoute = useMatches({
    select(matches) {
      return matches.some(({ routeId }) => routeId === '/project/$projectId/view/$viewId/')
    },
  })
  const view = useParams({ from: '/project/$projectId/view/$viewId' })
  const [opened, { open, close }] = useDisclosure(false)

  const headerVisible = useHeaderVisible()

  return (
    <>
      <AnimatePresence initial={false}>
        {headerVisible && (
          <NavigationPanel.Root
            panelPosition="right"
            hideBelow={'md'}
            initial={{ opacity: 0, y: -20, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -50 }}>
            <NavigationPanel.Body gap={'1'}>
              {isReactDiagramRoute
                ? (
                  <>
                    <TryNextLink view={view} />
                    <SelectProject />
                    {projects.length <= 1 && (
                      <button
                        type="button"
                        className={button({ variant: 'accent', size: 'md' })}
                        onClick={open}>
                        <IconShare className={iconClass} />
                        Share
                      </button>
                    )}
                    <ExportMenu
                      trigger="click-hover"
                      openDelay={300}
                      target={
                        <button type="button" className={menuTargetClass}>
                          Export
                          <IconChevronDown className={chevronClass} />
                        </button>
                      }
                    />
                  </>
                )
                : (
                  <Link
                    to={'../'}
                    // the tab of the shell the export was opened from
                    {...(tryNext && { search: true })}
                    className={button({ size: 'md' })}>
                    Back to diagram
                  </Link>
                )}

              <div role="separator" aria-orientation="vertical" className={separatorClass} />
              <ColorSchemeToggle />
            </NavigationPanel.Body>
          </NavigationPanel.Root>
        )}
      </AnimatePresence>
      {headerVisible && opened && <ShareModal onClose={close} />}
    </>
  )
})
