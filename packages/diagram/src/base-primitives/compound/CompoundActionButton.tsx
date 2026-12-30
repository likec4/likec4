// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { MouseEvent as ReactMouseEvent, ReactNode } from 'react'
import type { Simplify } from 'type-fest'
import type { BaseNodeProps } from '../../base/types'
import { cx } from '@likec4/styles/css'
import { actionBtn } from '@likec4/styles/recipes'
import { ActionIcon } from '@mantine/core'
import { useDebouncedValue } from '@mantine/hooks'
import { IconZoomScan } from '@tabler/icons-react'
import * as m from 'motion/react-m'
import { stopPropagation } from '../../utils/xyflow'
import { compoundActionBtn } from './actionbtns.css'
import { CompoundHeaderPart } from './CompoundHeader'

type CompoundActionButtonProps = Simplify<
  BaseNodeProps & {
    icon?: ReactNode
    ariaLabel?: string
    onClick: (e: ReactMouseEvent) => void
  }
>

const variants = {
  normal: {
    scale: 1,
    x: 0,
    y: 0,
  },
  hovered: {
    scale: 1.2,
    x: -1,
    y: -1,
  },
  whileHover: {
    scale: 1.4,
    x: -3,
    y: -1,
  },
  whileTap: {
    scale: 1,
  },
}

export function CompoundActionButton({
  selected,
  data: {
    hovered: isHovered = false,
  },
  icon,
  ariaLabel = 'Navigate to view',
  onClick,
}: CompoundActionButtonProps) {
  // Debounce first "isHovered"
  const debounced = useDebouncedValue(isHovered, isHovered ? 130 : 0)
  const isHoverDebounced = debounced[0] && isHovered
  const isActionVisible = selected || isHoverDebounced

  let variant: keyof typeof variants = isHoverDebounced ? 'hovered' : 'normal'

  return (
    <CompoundHeaderPart>
      <m.div
        initial={false}
        variants={variants}
        animate={variant}
        whileHover="whileHover"
        whileTap="whileTap"
        className="likec4-compound-navigation compound-action"
        onClick={stopPropagation}
        tabIndex={-1}
      >
        <ActionIcon
          className={cx(
            'nodrag nopan',
            compoundActionBtn({
              delay: isHovered && !isHoverDebounced,
            }),
            actionBtn({ variant: 'transparent' }),
          )}
          tabIndex={isActionVisible ? 0 : -1}
          inert={isActionVisible ? undefined : true}
          aria-label={ariaLabel}
          // Otherwise node receives click event and is selected
          onClick={onClick}
          onDoubleClick={stopPropagation}
        >
          {icon ?? <IconZoomScan stroke={2} />}
        </ActionIcon>
      </m.div>
    </CompoundHeaderPart>
  )
}
