// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import { type MenuProps, Menu, MenuDropdown, MenuItem, MenuLabel, MenuTarget } from '@mantine/core'
import { Link } from '@tanstack/react-router'
import { type ReactElement, useCallback, useState } from 'react'
import { enabledWebappExportFormats } from '../../export-formats'
import { useCurrentProject, useCurrentViewId } from '../../hooks'
import { menuLabelClass, menuRowClass } from './menu-styles'

const enableDownload = <P extends Record<string, unknown>>(params: P): P & { download: true } => ({
  ...params,
  download: true,
})

const enableJpegDownload = <P extends Record<string, unknown>>(params: P): P & { download: true; format: 'jpeg' } => ({
  ...params,
  download: true,
  format: 'jpeg' as const,
})

/**
 * Export menu of the current view (formats enabled for the project); nothing when no format is enabled.
 * `target` is the button that opens it.
 */
export function ExportMenu({ target, ...menuProps }: MenuProps & { target: ReactElement }) {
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
    <Menu width={200} {...menuProps}>
      <MenuTarget>{target}</MenuTarget>

      <MenuDropdown>
        <MenuLabel className={menuLabelClass}>Current view</MenuLabel>
        {enabledFormats.has('png') && (
          <MenuItem
            className={menuRowClass}
            renderRoot={(props) => (
              <Link
                {...props as {}}
                target="_blank"
                from="/project/$projectId"
                to="./export/$viewId/"
                params={{ viewId }}
                search={enableDownload}
              />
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
                {...props as {}}
                target="_blank"
                from="/project/$projectId"
                to="./export/$viewId/"
                params={{ viewId }}
                search={enableJpegDownload}
              />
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
                {...props as {}}
                from="/project/$projectId"
                to="./view/$viewId/dot/"
                params={{ viewId }}
                search />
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
                {...props as {}}
                from="/project/$projectId"
                to="./view/$viewId/d2/"
                params={{ viewId }}
                search />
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
                {...props as {}}
                from="/project/$projectId"
                to="./view/$viewId/mmd/"
                params={{ viewId }}
                search />
            )}>
            Export as .mmd
          </MenuItem>
        )}
        {enabledFormats.has('puml') && (
          <MenuItem
            className={menuRowClass}
            renderRoot={(props) => (
              <Link
                {...props as {}}
                from="/project/$projectId"
                to="./view/$viewId/puml/"
                params={{ viewId }}
                search />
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
