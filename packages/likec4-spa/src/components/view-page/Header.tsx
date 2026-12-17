// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import { css, cx } from '@likec4/styles/css'
import { button } from '@likec4/styles/recipes'
import {
  Menu,
  MenuDropdown,
  MenuItem,
  MenuLabel,
  MenuTarget,
} from '@mantine/core'
import { useDisclosure } from '@mantine/hooks'
import { useStore } from '@nanostores/react'
import { IconChevronDown, IconShare } from '@tabler/icons-react'
import {
  Link,
  useMatches,
  useRouteContext,
} from '@tanstack/react-router'
import { AnimatePresence } from 'motion/react'
import { memo, useCallback, useState } from 'react'
import { enabledWebappExportFormats } from '../../export-formats'
import { useCurrentProject, useCurrentViewId } from '../../hooks'
import { ColorSchemeToggle } from '../ColorSchemeToggle'
import { NavigationPanel } from '../NavigationPanel'
import { menuLabelClass, menuRowClass } from './menu-styles'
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
                    <ExportButton />
                  </>
                )
                : (
                  <Link
                    to={'../'}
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

const enableDownload = <P extends Record<string, unknown>>(params: P): P & { download: true } => ({
  ...params,
  download: true,
})

const enableJpegDownload = <P extends Record<string, unknown>>(params: P): P & { download: true; format: 'jpeg' } => ({
  ...params,
  download: true,
  format: 'jpeg' as const,
})

function ExportButton() {
  const [isDrawioLoading, setIsDrawioLoading] = useState(false)
  const project = useCurrentProject()
  const viewId = useCurrentViewId()
  const enabledFormats = new Set(enabledWebappExportFormats(project))

  const handleDrawioExport = useCallback(async () => {
    try {
      setIsDrawioLoading(true)
      const { loadDrawioSources } = await import('likec4:drawio')
      const { drawioEditUrl } = await loadDrawioSources(project.id)
      const url = drawioEditUrl(viewId)
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      console.error('Failed to export to Draw.io:', error)
    } finally {
      setIsDrawioLoading(false)
    }
  }, [project.id, viewId])

  if (enabledFormats.size === 0) {
    return null
  }

  return (
    <Menu width={200} trigger="click-hover" openDelay={300}>
      <MenuTarget>
        <button type="button" className={menuTargetClass}>
          Export
          <IconChevronDown className={chevronClass} />
        </button>
      </MenuTarget>

      <MenuDropdown>
        <MenuLabel className={menuLabelClass}>Current view</MenuLabel>
        {enabledFormats.has('png') && (
          <MenuItem
            className={menuRowClass}
            renderRoot={(props) => (
              <Link
                target="_blank"
                to="/project/$projectId/export/$viewId/"
                params={{ projectId: project.id, viewId }}
                search={enableDownload}
                {...props} />
            )}
          >
            Export as .png
          </MenuItem>
        )}
        {enabledFormats.has('jpg') && (
          <MenuItem
            className={menuRowClass}
            renderRoot={(props) => (
              <Link
                target="_blank"
                to="/project/$projectId/export/$viewId/"
                params={{ projectId: project.id, viewId }}
                search={enableJpegDownload}
                {...props} />
            )}
          >
            Export as .jpg
          </MenuItem>
        )}
        {enabledFormats.has('dot') && (
          <MenuItem
            className={menuRowClass}
            renderRoot={(props) => (
              <Link
                to="/project/$projectId/view/$viewId/dot/"
                params={{ projectId: project.id, viewId }}
                search
                {...props} />
            )}
          >
            Export as .dot
          </MenuItem>
        )}
        {enabledFormats.has('d2') && (
          <MenuItem
            className={menuRowClass}
            renderRoot={(props) => (
              <Link
                to="/project/$projectId/view/$viewId/d2"
                params={{ projectId: project.id, viewId }}
                search
                {...props} />
            )}
          >
            Export as .d2
          </MenuItem>
        )}
        {enabledFormats.has('mmd') && (
          <MenuItem
            className={menuRowClass}
            renderRoot={(props) => (
              <Link
                to="/project/$projectId/view/$viewId/mmd"
                params={{ projectId: project.id, viewId }}
                search
                {...props} />
            )}>
            Export as .mmd
          </MenuItem>
        )}
        {enabledFormats.has('puml') && (
          <MenuItem
            className={menuRowClass}
            renderRoot={(props) => (
              <Link
                to="/project/$projectId/view/$viewId/puml"
                params={{ projectId: project.id, viewId }}
                search
                {...props} />
            )}>
            Export as .puml
          </MenuItem>
        )}
        {enabledFormats.has('drawio') && (
          <MenuItem className={menuRowClass} disabled={isDrawioLoading} onClick={handleDrawioExport}>
            Export to Draw.io
          </MenuItem>
        )}
        {/*
          <MenuItem disabled>Export to Miro</MenuItem>
        <MenuItem disabled>Export to Notion</MenuItem>
        <MenuDivider />
        <MenuLabel>All views</MenuLabel>
        <MenuItem disabled>
          Download as ZIP
        </MenuItem> */}
      </MenuDropdown>
    </Menu>
  )
}
