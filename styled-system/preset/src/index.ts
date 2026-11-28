import { type Preset, definePreset } from '@pandacss/dev'
import { animationStyles, keyframes } from './animations.ts'
import { conditions } from './conditions.ts'
import { vars as likec4vars } from './defaults/vars.ts'
import { globalCss } from './globalCss.ts'
import { globalVars } from './globalVars.ts'
import { layerStyles } from './layer-styles.ts'
import { patterns } from './pattens/index.ts'
import * as recipes from './recipes/index.ts'
import * as slotRecipes from './slot-recipes/index.ts'
import { textStyles } from './text-styles.ts'
import { semanticTokens } from './tokens-semantic/index.ts'
import { tokens } from './tokens/index.ts'
import { utilities } from './utilities.ts'

export const theme = {
  // desktop-first; values align to the layout width variants (wide = xl)
  breakpoints: {
    xs: '36em',
    sm: '48em',
    md: '62em',
    lg: '75em',
    xl: '88em',
  },
  textStyles,
  layerStyles,
  tokens,
  semanticTokens,
  recipes,
  slotRecipes,
  containerNames: ['likec4-root', 'likec4-dialog'],
  containers: {
    xs: '384px',
    sm: '640px',
    md: '768px',
    lg: '1024px',
  },
  keyframes,
  animationStyles,
}
export const likec4preset: Preset = /* @__PURE__ */ definePreset({
  name: 'likec4',
  globalVars,
  globalCss: {
    extend: globalCss,
  },
  conditions,
  patterns,
  utilities,
  theme: {
    extend: {
      ...theme,
      colorPalette: {
        include: [
          'subflow',
          'subflow.*',
        ],
      },
    },
  },
})

export const vars = {
  likec4: likec4vars,
}
