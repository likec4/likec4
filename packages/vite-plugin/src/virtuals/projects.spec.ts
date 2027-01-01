// SPDX-License-Identifier: MIT
//
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.

import { describe, it } from 'vitest'
import { generateCombinedProjects } from './_shared'
import { projectsModule } from './projects'

describe('projects virtual module capabilities', () => {
  it('publishes effective export formats for every project', async ({ expect }) => {
    const result = await projectsModule.load.call({} as any, {
      projects: [
        {
          id: 'all',
          title: undefined,
          config: {},
        },
        {
          id: 'configured',
          title: 'Configured',
          config: {
            webapp: {
              exportFormats: ['drawio', 'jpg', 'dot'],
              relationshipsBrowser: {
                defaultScope: 'global',
              },
            },
          },
        },
      ],
    } as any)

    expect(result).toMatchObject({
      moduleType: 'js',
    })
    const code = typeof result === 'string' ? result : result.code
    expect(code).toContain('exportFormats:[\'png\',')
    expect(code).toContain('id:\'configured\'')
    expect(code).toContain('relationshipBrowserDefaultScope:\'view\'')
    expect(code).toContain('relationshipBrowserDefaultScope:\'global\'')
    expect(code).toContain('exportFormats:[\'jpg\',\'dot\',\'drawio\']')
  })

  const groupsCode = async (groupBy: unknown) => {
    const result = await projectsModule.load.call({} as any, {
      projects: [
        { id: 'cart', config: { metadata: { area: 'Sales' } } },
        { id: 'spec', config: {} },
      ],
      projectsOverview: { groupBy },
    } as any)
    return typeof result === 'string' ? result : result.code
  }

  it('publishes the groups of the projects overview', async ({ expect }) => {
    expect(await groupsCode('area')).toContain(`'$projectGroups', [{title:'Sales',projects:['cart']}], deepEqual)`)
  })

  it('when groupBy throws then the projects are not grouped', async ({ expect }) => {
    const code = await groupsCode(() => {
      throw new Error('boom')
    })
    expect(code).toContain(`'$projectGroups', [], deepEqual)`)
    expect(code).toContain('id:\'cart\'')
  })

  it('generates combined export modules only for projects that enable the format', async ({ expect }) => {
    const mod = generateCombinedProjects('dot', 'loadDotSources', 'dot')
    const result = await mod.load.call({} as any, {
      projects: [
        {
          id: 'exports-dot',
          config: {
            webapp: {
              exportFormats: ['dot'],
            },
          },
        },
        {
          id: 'without-dot',
          config: {
            webapp: {
              exportFormats: ['png'],
            },
          },
        },
      ],
    } as any)

    const code = typeof result === 'string' ? result : result.code
    expect(code).toContain('"exports-dot": () => import("likec4:dot\\u002Fexports-dot")')
    // Disabled project is registered with a stub that rejects, its module is never imported
    expect(code).not.toContain('likec4:dot\\u002Fwithout-dot')
    expect(code).toContain(
      '"without-dot": async () => { throw new Error("Project without-dot does not enable dot export") }',
    )
    // Unknown project ids are rejected, there is no fallback to another project
    expect(code).toContain('return Promise.reject(new Error(message))')
    expect(code).not.toContain('Falling back to project')
    expect(code).not.toContain('??=')
  })

  it('makes a new project available to the first copy of the combined module after a hot update', async ({ expect }) => {
    const hot = { data: {}, accept: () => {} }
    const evaluate = async (ids: string[]) => {
      const result = await generateCombinedProjects('model', 'loadModel').load.call({} as any, {
        projects: ids.map(id => ({ id, config: {} })),
      } as any)
      const code = (typeof result === 'string' ? result : result.code)
        .replace(/^export /gm, '')
        .replaceAll('import.meta.hot', 'hot')
        .replace(/import\(("[^"]+")\)/g, 'Promise.resolve($1)')
      return new Function('hot', `${code}\nreturn loadModel`)(hot) as (id: string) => Promise<string>
    }

    const first = await evaluate(['a'])
    await evaluate(['a', 'b'])

    await expect(first('b')).resolves.toBe('likec4:model/b')
  })

  it('generates parseable combined export modules for escaped project ids', async ({ expect }) => {
    const mod = generateCombinedProjects('dot', 'loadDotSources', 'dot')
    const result = await mod.load.call({} as any, {
      projects: [
        {
          id: 'weird-project</script>\u2028with-slash',
          config: {
            webapp: {
              exportFormats: ['dot'],
            },
          },
        },
      ],
    } as any)

    const code = typeof result === 'string' ? result : result.code
    expect(code).not.toContain('</script>')
    await expect(import(`data:text/javascript,${encodeURIComponent(code)}`)).resolves.toMatchObject({
      loadDotSources: expect.any(Function),
      loadDotSourcesRegistry: expect.any(Object),
    })
  })
})
