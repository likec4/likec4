import { defineSemanticTokens } from '@pandacss/dev'

/**
 * Semantic gradients. Use with `bgGradient`, or `{gradients.<name>}` in raw values.
 */
export const gradients = defineSemanticTokens.gradients({
  canvas: {
    vignette: {
      description: 'Vignette over the diagram canvas: darkens the edges so the content in the middle reads first. ' +
        'Drawn under the background pattern and nodes, fixed to the viewport (does not pan). ' +
        'Opt-in: only inside an element with `data-likec4-vignette` (set by the host app)',
      value: {
        base: 'radial-gradient(ellipse 80% 70% at 50% 45%, transparent 60%, rgba(0,0,0,0.06))',
        _dark: 'radial-gradient(ellipse 80% 70% at 50% 45%, transparent 55%, rgba(0,0,0,0.45))',
      },
    },
  },
})
