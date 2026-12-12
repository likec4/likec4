import { defineSemanticTokens } from '@pandacss/dev'
import { alpha } from '../helpers.ts'
import { tagColors } from './semantic-colors.tags.ts'
import { black, orange, value, white, yellow } from './value.ts'

/**
 * Domain colors: things that come from the model and live on the diagram
 * (canvas, tags, model diff, layout drift, walkthrough).
 *
 * UI chrome never takes these: use `surface`, `text`, `border`, `accent`, `status`.
 */
export const { diagram, likec4 } = defineSemanticTokens.colors({
  diagram: {
    background: {
      DEFAULT: value({
        description: 'Diagram background, same as `surface.canvas`',
        value: '{colors.surface.canvas}',
      }),
      pattern: value({
        description: 'Dots / lines of the diagram background pattern',
        value: 'rgba(0,0,0,0.09)',
        dark: 'rgba(255,255,255,0.07)',
      }),
    },
  },

  likec4: {
    mixColor: value({
      description: 'Contrast color to mix into a background with `color-mix` for hover tints ' +
        '(edge labels, edge action buttons). Black in light mode, white in dark',
      value: black,
      dark: white,
    }),

    tag: {
      DEFAULT: value({
        description: 'Background of a model tag, default color (tomato). ' +
          'Per-color tokens: `likec4.tag.<color>.*`. Text on it: `likec4.tag.text`',
        value: `{colors.likec4.tag.tomato}`,
      }),
      hover: value({
        description: 'Hovered background of a model tag, default color',
        value: `{colors.likec4.tag.tomato.hover}`,
      }),
      border: value({
        description: 'Border of a model tag, default color',
        value: `{colors.likec4.tag.tomato.border}`,
      }),
      text: value({
        description: 'Text of a model tag, default color',
        value: `{colors.likec4.tag.tomato.text}`,
      }),
      ...tagColors,
    },

    walkthrough: {
      parallelFrame: value({
        description: 'Frame around parallel steps during a dynamic view walkthrough',
        value: orange[8],
        dark: orange[6],
      }),
      parallelText: value({
        description: 'Text in the parallel-frame color (step count, "parallel" label): darker in light theme, ' +
          'so it keeps 4.5:1 on the panel',
        value: '#c2410c',
        dark: orange[6],
      }),
    },

    // Layout drift: saved (manual) snapshot vs latest auto layout
    compare: {
      manual: value({
        description: 'Layout drift: marks of the saved (manually adjusted) layout',
        value: '{colors.status.warning.filled}',
      }),
      outline: value({
        description: 'Layout drift: outline around nodes and edges that drifted',
        value: orange[8],
        dark: alpha(orange[6], 80),
      }),
      latest: value({
        description: 'Layout drift: marks of the latest auto layout',
        value: '{colors.status.success.filled}',
      }),
    },

    // Model diff colors (compare views and removal impact)
    diff: {
      added: value({
        description: 'Model diff: elements and relationships that were added',
        value: '{colors.status.success.filled}',
      }),
      modified: value({
        description: 'Model diff: elements and relationships that were modified',
        value: yellow[8],
      }),
      removed: value({
        description: 'Model diff: elements and relationships that were removed',
        value: '{colors.status.danger.filled}',
      }),
      orphan: value({
        description: 'Model diff: elements left without relationships after a removal',
        value: orange[8],
      }),
    },
  },
})
