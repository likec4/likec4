import type { Config } from '@pandacss/dev'
import { txt } from './txt'
import { unstyledButton } from './unstyledButton'

type ExtendablePatternConfig = NonNullable<Config['patterns']>

export const patterns: ExtendablePatternConfig = {
  extend: {
    vstack: {
      defaultValues: {
        alignItems: 'stretch',
        gap: 'sm',
      },
    },
    hstack: {
      defaultValues: {
        gap: 'sm',
      },
    },
    txt,
    unstyledButton,
  },
}
