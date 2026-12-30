import { describe, it } from 'vitest'
import { projectsOverviewModule } from './projectsOverview'

describe('projectsOverview virtual module', () => {
  it('when the workspace has one project then exports an empty overview, not null', async ({ expect }) => {
    const code = await projectsOverviewModule.load.call({} as any, {
      projects: [{ id: 'only', title: undefined, config: {} }],
      likec4: {} as any,
      projectsOverview: undefined,
    } as any)

    expect(code).toMatch(/export let \$viewdata = atom\(\{.*nodes:\[\],edges:\[\].*\}\)/)
    expect(code).toContain('export let $exports = atom({formats:[]})')
    expect(code).not.toContain('null)')
  })
})
