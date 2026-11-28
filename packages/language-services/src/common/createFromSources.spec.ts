import { describe, it } from 'vitest'
import { fromSources } from '../node'

describe('createFromSources', () => {
  it('keeps markdown views (*.c4.md) out of the DSL documents', async ({ expect }) => {
    await using likec4 = await fromSources({
      'model.c4': `
        specification {
          element component
        }
        model {
          a = component
          b = component
          a -> b
        }
      `,
      'flows/checkout.c4.md': '# Checkout\n\n## [[a]] -> [[b]]: Calls\n',
    })
    // Not parsed as DSL (would be `flows/checkout.c4.md.c4` with syntax errors)
    expect(likec4.documentCount()).toBe(1)
    expect(likec4.hasErrors()).toBe(false)
    expect(likec4.documentPaths().some(path => path.includes('checkout'))).toBe(false)
  })
})
