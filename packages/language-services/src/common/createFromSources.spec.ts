import { describe, it } from 'vitest'
import { fromSources } from '../node'

const model = `
  specification {
    element component
  }
  model {
    a = component
    b = component
    a -> b
  }
`

describe('createFromSources', () => {
  it('keeps markdown views (*.c4.md) out of the DSL documents', async ({ expect }) => {
    await using likec4 = await fromSources({
      'model.c4': model,
      'flows/checkout.c4.md': '# Checkout\n\n## [[a]] -> [[b]]: Calls\n',
    })
    // Not parsed as DSL (would be `flows/checkout.c4.md.c4` with syntax errors)
    expect(likec4.documentPaths().filter(path => path.endsWith('.c4'))).toHaveLength(1)
    expect(likec4.hasErrors()).toBe(false)
    // Counted as documents of the workspace
    expect(likec4.documentCount()).toBe(2)
    expect(likec4.documentPaths().filter(path => path.endsWith('checkout.c4.md'))).toHaveLength(1)
    const computed = await likec4.computedModel()
    expect(computed.findView('checkout')).not.toBeNull()
  })

  it('reports errors of markdown views', async ({ expect }) => {
    await using likec4 = await fromSources(
      {
        'model.c4': model,
        'flows/checkout.c4.md': '# Checkout\n\n## [[a]] -> [[b]]: Calls\n\n## [[a]] -> [[unknown]]: Fails\n',
      },
      { printErrors: false },
    )
    expect(likec4.hasErrors()).toBe(true)
    const errors = likec4.getErrors()
    expect(errors).toEqual([
      expect.objectContaining({
        sourceFsPath: expect.stringMatching(/flows[/\\]checkout\.c4\.md$/),
        line: 4,
        range: {
          start: { line: 4, character: expect.any(Number) },
          end: { line: 4, character: expect.any(Number) },
        },
      }),
    ])
    expect(errors[0]!.message).toContain('unknown')

    await expect(
      fromSources(
        { 'model.c4': model, 'flows/checkout.c4.md': '# Checkout\n\n## [[a]] -> [[unknown]]: Fails\n' },
        { throwIfInvalid: true },
      ),
    ).rejects.toThrow(/checkout\.c4\.md/)
  })
})
