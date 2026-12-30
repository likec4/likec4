// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import type { RelationshipsBrowserTypes } from '../_types'
import { css } from '@likec4/styles/css'
import { Tooltip } from '@mantine/core'
import { EdgeActionButton, EdgeLabel } from '../../../base-primitives'
import { useEnabledFeatures } from '../../../context'
import { useDiagram } from '../../../hooks/useDiagram'
import { useRelationshipsBrowser } from '../hooks'

const warningTooltip = css({
  backgroundColor: 'status.warning.filled',
  color: 'status.warning.filled.text',
})

type EdgeProps = Pick<RelationshipsBrowserTypes.EdgeProps, 'id' | 'data' | 'selected' | 'selectable'>

export function RelationshipEdgeLabel({ edgeProps }: { edgeProps: EdgeProps }) {
  const browser = useRelationshipsBrowser()
  const diagram = useDiagram()
  const { enableNavigateTo } = useEnabledFeatures()
  const { navigateTo, existsInCurrentView } = edgeProps.data

  const label = (
    <EdgeLabel
      edgeProps={edgeProps}
      className={css({
        transition: 'fast',
      })}
    >
      {enableNavigateTo && navigateTo && (
        <EdgeActionButton
          onClick={e => {
            e.stopPropagation()
            diagram.navigateTo(navigateTo)
          }} />
      )}
    </EdgeLabel>
  )

  if (existsInCurrentView) {
    return label
  }

  return (
    <Tooltip
      classNames={{ tooltip: warningTooltip }}
      label="This relationship is not included in the current view"
      // withinPortal={false}
      portalProps={{
        target: `#${browser.rootElementId}`,
      }}
      openDelay={800}
    >
      {label}
    </Tooltip>
  )
}
