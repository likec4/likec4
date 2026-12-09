import { describe, expect, it } from 'vitest'
import { createMCPTestPair } from './test-utils'

const DSL = `
  specification {
    element system
  }
  model {
    cloud = system 'Cloud System'
  }
`

describe('createMCPServer — read-only', () => {
  it('registers apply-semantic-layout by default', async () => {
    await using pair = await createMCPTestPair(DSL)
    const { tools } = await pair.client.listTools()
    const { prompts } = await pair.client.listPrompts()
    expect(tools.map(t => t.name)).toContain('apply-semantic-layout')
    expect(prompts.map(p => p.name)).toContain('apply_semantic_layout')
  })

  it('does not register the tools and prompts that write', async () => {
    await using pair = await createMCPTestPair({ dsl: DSL, readOnly: true })
    const { tools } = await pair.client.listTools()
    const { prompts } = await pair.client.listPrompts()
    const names = tools.map(t => t.name)
    expect(names).not.toContain('apply-semantic-layout')
    expect(prompts.map(p => p.name)).not.toContain('apply_semantic_layout')
    expect(names).toContain('read-view')
    expect(names).toContain('preview-view')
  })
})
