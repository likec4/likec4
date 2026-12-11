import { defineSemanticTokens } from '@pandacss/dev'
import { dark, gray, value } from './value.ts'

/**
 * Border colors for UI chrome. Accent and status borders live in `accent.*.border` and `status.*.filled`.
 */
export const { border } = defineSemanticTokens.colors({
  border: {
    subtle: value({
      description: 'Dividers and separators inside a surface, hairline border of panels and popovers',
      value: 'rgba(0,0,0,0.12)',
      dark: 'rgba(255,255,255,0.10)',
    }),
    default: value({
      description: 'Borders of inputs, cards and other standalone controls',
      value: gray[4],
      dark: 'rgba(255,255,255,0.14)',
    }),
    strong: value({
      description: 'Emphasized borders: hovered inputs, borders that must stand out against `surface.sunken`',
      value: gray[5],
      dark: dark[3],
    }),
    field: value({
      description: 'Border of inputs, selects and textareas: ≥3:1 against `surface.default` and `surface.canvas`. ' +
        'Draw it around the field, the field fill alone is not a boundary',
      value: gray[6],
      dark: '#767676',
    }),
    focus: value({
      description: 'Keyboard focus ring. Keep an offset when it sits on `accent.filled`',
      value: '{colors.likec4.accent.6}',
      dark: '{colors.likec4.accent.4}',
    }),
    disabled: value({
      description: 'Borders of disabled controls',
      value: '{colors.border.subtle}',
    }),
  },
})
