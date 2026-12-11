import { describe, it } from 'vitest'
import { projectsOverviewModule } from './projectsOverview'

describe('projectsOverview virtual module', () => {
  it('when the workspace has one project then exports the empty atoms of every name the app imports', async ({ expect }) => {
    const code = await projectsOverviewModule.load.call({} as any, {
      projects: [{ id: 'only', title: undefined, config: {} }],
      likec4: {} as any,
      projectsOverview: undefined,
    } as any)

    expect(code).toContain('export let $viewdata')
    expect(code).toContain('export let $exports')
  })
})
