import { defineSemanticTokens } from '@pandacss/dev'

/**
 * Semantic shadows of surfaces (see layer styles `surface.*`).
 * The hairline border is not part of the shadow: surfaces draw it with `border.subtle`,
 * so the shadow can be dropped (docked panel) without losing the edge.
 */
export const shadows = defineSemanticTokens.shadows({
  panel: {
    description: 'Panel floating over the canvas: soft lift. Dropped when the panel is docked ([data-docked])',
    value: {
      base: '0 1px 2px -1px rgba(0,0,0,0.06), 0 2px 4px 0 rgba(0,0,0,0.04), 0 16px 40px -16px rgba(0,0,0,0.14)',
      _dark: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 16px 40px -12px rgba(0,0,0,0.65)',
    },
  },
  popover: {
    description: 'Menus, popovers, previews: the only shadow on top of a panel',
    value: '{shadows.panel}',
  },
})
