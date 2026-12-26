import { defineSemanticTokens } from '@pandacss/dev'
import { colors } from './semantic-colors.ts'
import { gradients } from './semantic-gradients.ts'
import { shadows } from './semantic-shadows.ts'

export const semanticTokens = defineSemanticTokens({
  colors,
  gradients,
  shadows,
})
