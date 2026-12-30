// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { DeploymentFqn, Fqn } from '@likec4/core'
import type { BaseNodeData } from '../../../base/types'
import type { Types } from '../../types'
import { scalar } from '@likec4/core'
import { css } from '@likec4/styles/css'
import {
  type ElementTagsProps,
  CompoundDetailsButton,
  CompoundNodeContainer,
  CompoundTitle,
  DefaultHandles,
  ElementData,
  ElementDetailsButton,
  ElementNodeContainer,
  ElementShape,
  ElementTags as ElementTagsPrimitive,
} from '../../../base-primitives'
import { useEnabledFeatures } from '../../../context/DiagramFeatures'
import { useCallbackRef } from '../../../hooks'
import { useDiagram } from '../../../hooks/useDiagram'
import { detailsSubject } from '../../../overlays/element-details/subject'
import { CompoundActions } from './CompoundActions'
import { DeploymentElementActions, ElementActions } from './ElementActions'
import { NodeDrifts } from './NodeDrifts'
import { NodeNotes } from './NodeNotes'
import { CompoundDeploymentToolbar, CompoundElementToolbar } from './toolbar/CompoundToolbar'
import { DeploymentElementToolbar, ElementToolbar } from './toolbar/ElementToolbar'

function ElementTags(props: ElementTagsProps) {
  const diagram = useDiagram()

  return (
    <ElementTagsPrimitive
      onTagClick={useCallbackRef((tag) => {
        diagram.openSearch(tag)
      })}
      onTagMouseEnter={useCallbackRef((tag) => {
        diagram.send({ type: 'tag.highlight', tag })
      })}
      onTagMouseLeave={useCallbackRef((_tag) => {
        diagram.send({ type: 'tag.unhighlight' })
      })}
      {...props}
    />
  )
}

export function ElementDetailsButtonWithHandler(
  props: {
    id: string
    selected?: boolean
    data: BaseNodeData & {
      modelFqn?: Fqn | null | undefined
      deploymentFqn?: DeploymentFqn | null | undefined
    }
  },
) {
  const diagram = useDiagram()
  const subject = detailsSubject(props.data)

  if (!subject) return null

  return (
    <ElementDetailsButton
      {...props}
      onClick={e => {
        e.stopPropagation()
        diagram.openNodeDetails(scalar.NodeId(props.id))
      }} />
  )
}

export function CompoundDetailsButtonWithHandler(
  props: Types.NodeProps<'compound-deployment' | 'compound-element'>,
) {
  const diagram = useDiagram()
  const subject = detailsSubject(props.data)

  if (!subject) return null

  return (
    <CompoundDetailsButton
      {...props}
      onClick={e => {
        e.stopPropagation()
        diagram.openNodeDetails(scalar.NodeId(props.id))
      }} />
  )
}

/**
 * Renders an element node.
 */
export function ElementNode(props: Types.NodeProps<'element'>) {
  const {
    enableCompareWithLatest,
    enableElementTags,
    enableElementDetails,
    enableReadOnly,
    enableEditNodeToolbar,
    enableNotes,
  } = useEnabledFeatures()
  return (
    <ElementNodeContainer nodeProps={props}>
      {enableCompareWithLatest && <NodeDrifts nodeProps={props} />}
      <ElementShape {...props} />
      <ElementData {...props} aria-hidden />
      {enableElementTags && <ElementTags {...props} />}
      <ElementActions {...props} />
      {enableElementDetails && <ElementDetailsButtonWithHandler {...props} />}
      {!enableReadOnly && enableEditNodeToolbar && <ElementToolbar {...props} />}
      {enableNotes && <NodeNotes {...props} />}
      <DefaultHandles direction={props.data.viewLayoutDir} />
    </ElementNodeContainer>
  )
}

export function DeploymentNode(props: Types.NodeProps<'deployment'>) {
  const {
    enableCompareWithLatest,
    enableElementTags,
    enableElementDetails,
    enableReadOnly,
    enableEditNodeToolbar,
    enableNotes,
  } = useEnabledFeatures()
  return (
    <ElementNodeContainer nodeProps={props}>
      {enableCompareWithLatest && <NodeDrifts nodeProps={props} />}
      <ElementShape {...props} />
      <ElementData {...props} aria-hidden />
      {enableElementTags && <ElementTags {...props} />}
      <DeploymentElementActions {...props} />
      {enableElementDetails && <ElementDetailsButtonWithHandler {...props} />}
      {!enableReadOnly && enableEditNodeToolbar && <DeploymentElementToolbar {...props} />}
      {enableNotes && <NodeNotes {...props} />}
      <DefaultHandles direction={props.data.viewLayoutDir} />
    </ElementNodeContainer>
  )
}

// in the color of what the drift is, as the frame of an element (see `NodeDrifts`)
const compoundHasDrifts = css({
  '&:has(.likec4-node-drifts)': {
    outlineColor: 'likec4.diff.modified',
    outlineWidth: 'extra',
    outlineStyle: 'dashed',
    outlineOffset: '1.5',
  },
  '&:has(.likec4-node-drifts[data-drift-kind=added])': {
    outlineColor: 'likec4.diff.added',
  },
  '&:has(.likec4-node-drifts[data-drift-kind=removed])': {
    outlineColor: 'likec4.diff.removed',
  },
})

const hasDrifts = (props: Types.NodeProps) => {
  return props.data.drifts && props.data.drifts.length > 0
}

export function CompoundElementNode(props: Types.NodeProps<'compound-element'>) {
  const { enableElementDetails, enableReadOnly, enableCompareWithLatest, enableEditNodeToolbar } = useEnabledFeatures()
  return (
    <CompoundNodeContainer
      className={enableCompareWithLatest && hasDrifts(props) ? compoundHasDrifts : undefined}
      nodeProps={props}
    >
      {enableCompareWithLatest && <NodeDrifts nodeProps={props} />}
      <CompoundTitle {...props} aria-hidden />
      <CompoundActions {...props} />
      {enableElementDetails && <CompoundDetailsButtonWithHandler {...props} />}
      {!enableReadOnly && enableEditNodeToolbar && <CompoundElementToolbar {...props} />}
      <DefaultHandles direction={props.data.viewLayoutDir} />
    </CompoundNodeContainer>
  )
}

export function CompoundDeploymentNode(props: Types.NodeProps<'compound-deployment'>) {
  const { enableElementDetails, enableReadOnly, enableCompareWithLatest, enableEditNodeToolbar } = useEnabledFeatures()
  const showDrifts = enableCompareWithLatest && hasDrifts(props)
  return (
    <CompoundNodeContainer
      className={showDrifts ? compoundHasDrifts : undefined}
      nodeProps={props}
    >
      {enableCompareWithLatest && <NodeDrifts nodeProps={props} />}
      <CompoundTitle {...props} aria-hidden />
      <CompoundActions {...props} />
      {enableElementDetails && <CompoundDetailsButtonWithHandler {...props} />}
      {!enableReadOnly && enableEditNodeToolbar && <CompoundDeploymentToolbar {...props} />}
      <DefaultHandles direction={props.data.viewLayoutDir} />
    </CompoundNodeContainer>
  )
}

export function ViewGroupNode(props: Types.NodeProps<'view-group'>) {
  const { enableCompareWithLatest } = useEnabledFeatures()
  const showDrifts = enableCompareWithLatest && hasDrifts(props)
  return (
    <CompoundNodeContainer
      className={showDrifts ? compoundHasDrifts : undefined}
      nodeProps={props}
    >
      {enableCompareWithLatest && <NodeDrifts nodeProps={props} />}
      <CompoundTitle {...props} aria-hidden />
      <DefaultHandles direction={props.data.viewLayoutDir} />
    </CompoundNodeContainer>
  )
}
