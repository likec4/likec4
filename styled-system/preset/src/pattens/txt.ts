import type { LiteralUnion } from '@pandacss/types'
import type { ThemeColor } from '../defaults/types'
import { definePattern } from '@pandacss/dev'
import { ThemeColors } from '../defaults/types'

export const txt = definePattern({
  properties: {
    inline: {
      description: 'Whether the text should be inline (default: false)',
      type: 'boolean',
    },
    medium: {
      description: 'Font weight medium (default: false)',
      type: 'boolean',
    },
    semibold: {
      description: 'Font weight semibold (default: false)',
      type: 'boolean',
    },
    caption: {
      description: 'Text style caption',
      type: 'boolean',
    },
    dimmed: {
      description: 'Whether the text should be dimmed (default: false)',
      type: 'boolean',
    },
    nouserselect: {
      description: 'Whether the text should not be selectable (default: false)',
      type: 'boolean',
    },
    lh: {
      type: 'token',
      value: 'lineHeights',
    },
    size: {
      type: 'token',
      value: 'fontSizes',
    },
    fw: {
      type: 'token',
      value: 'fontWeights',
    },
    likec4color: {
      type: 'enum',
      value: [...ThemeColors] as Array<LiteralUnion<ThemeColor>>,
    },
  },
  defaultValues: {
    size: 'md',
  },
  transform(props, _helpers) {
    let { inline, size, dimmed, caption, lh, fw, likec4color, nouserselect, medium, semibold, ...rest } = props
    if (dimmed && likec4color) {
      throw new Error('dimmed and likec4color are mutually exclusive')
    }
    let hasTextStyle = typeof rest['textStyle'] === 'string' && rest['textStyle'] !== ''

    if (hasTextStyle && caption === true) {
      throw new Error('textStyle and caption are mutually exclusive')
    }
    if (caption === true && dimmed === true) {
      throw new Error('caption and dimmed are mutually exclusive')
    }

    if (caption) {
      rest['textStyle'] = 'caption'
      hasTextStyle = true
    }

    if (!hasTextStyle) {
      rest['textStyle'] = dimmed ? `dimmed.${size}` : size
      hasTextStyle = true
    }

    if (!hasTextStyle) {
      rest['fontSize'] ??= size
      if (dimmed) {
        rest['color'] ??= 'text.dimmed'
      }
    }

    return {
      cursor: 'default',
      display: 'block',
      ...(inline && { display: 'inline-block' }),
      ...(likec4color && { 'data-likec4-color': likec4color }),
      ...(nouserselect && { userSelect: 'none' }),
      ...(medium && { fontWeight: 'medium' }),
      ...(semibold && { fontWeight: 'semibold' }),
      ...(lh && { lineHeight: lh }),
      ...(fw && { fontWeight: fw }),
      ...rest,
    }
  },
  jsxElement: 'span',
  jsxName: 'Txt',
  jsx: ['Txt'],
})
