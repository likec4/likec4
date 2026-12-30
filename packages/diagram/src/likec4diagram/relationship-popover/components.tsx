// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
import type { Color } from '@likec4/core/types'
import type { ComponentPropsWithRef } from 'react'
import { styled } from '@likec4/styles/jsx'
import { txt } from '@likec4/styles/patterns'

export const Endpoint = ({ likec4color, ...props }: ComponentPropsWithRef<'div'> & { likec4color: Color }) => {
  return (
    <div
      {...props}
      data-likec4-color={likec4color}
      className={txt({
        size: 'xxs',
        fontWeight: 'medium',
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        truncate: true,
        paddingX: '1',
        paddingY: '0.5',
        rounded: 'xs',
        background: {
          _light: 'var(--likec4-palette-fill)/90',
          _dark: 'var(--likec4-palette-fill)/60',
        },
        color: {
          _light: 'var(--likec4-palette-hiContrast)',
          _dark: 'var(--likec4-palette-loContrast)',
        },
      })}
      style={{ minWidth: 0, maxWidth: 160 }}
    />
  )
}

export const RelationshipTitle = styled('div', {
  base: {
    whiteSpace: 'preserve-breaks',
    fontSize: 'sm',
    lineHeight: 'sm',
    userSelect: 'all',
    overflowWrap: 'anywhere',
    minWidth: '0',
    wordBreak: 'break-all',
    textWrap: 'balance',
  },
})
