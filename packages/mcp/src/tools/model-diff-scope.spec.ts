import { describe } from 'vitest'
import { createMCPTest } from '../__tests__/test-utils'

const removeScopedView = `
  specification {
    element system
    element component
  }
  model {
    cloud = system 'Cloud' {
      api = component 'API'
      legacy = component 'Legacy'
    }
    cloud.api -> cloud.legacy 'calls'
  }
  views {
    view cloud of cloud {
      include *
    }
    view legacy of cloud.legacy {
      include *
    }
  }
  diff rfc 'Remove legacy' {
    remove {
      cloud.legacy
    }
  }
`

const addDiffOnlyView = `
  specification {
    element system
    element component
  }
  model {
    cloud = system 'Cloud' {
      api = component 'API'
      legacy = component 'Legacy'
    }
  }
  views {
    view cloud of cloud {
      include *
    }
  }
  diff rfc {
    views {
      dynamic view flow {
        variant sequence
        cloud.api -> cloud.legacy 'calls'
      }
    }
  }
`

const it = createMCPTest(removeScopedView)
const itDiffOnlyView = createMCPTest(addDiffOnlyView)

describe('model diff scope', () => {
  it('read-element — when a view is scoped to a removed element then reads a surviving element in to-be mode', async ({ callTool, expect }) => {
    const data = await callTool.structured('read-element', {
      id: 'cloud.api',
      project: 'default',
      diffId: 'rfc',
      mode: 'to-be',
    })
    expect(data).toMatchObject({ id: 'cloud.api' })
  })

  it('read-element — when a view is scoped to a removed element then reads a surviving element in changes mode', async ({ callTool, expect }) => {
    const data = await callTool.structured('read-element', {
      id: 'cloud.api',
      project: 'default',
      diffId: 'rfc',
      mode: 'changes',
    })
    expect(data).toMatchObject({ id: 'cloud.api' })
  })

  it('read-element — when the element is removed by the diff then finds it in changes mode', async ({ callTool, expect }) => {
    const data = await callTool.structured('read-element', {
      id: 'cloud.legacy',
      project: 'default',
      diffId: 'rfc',
      mode: 'changes',
    })
    expect(data).toMatchObject({ id: 'cloud.legacy' })
  })
})

describe('render-view with diff-only views', () => {
  itDiffOnlyView(
    'render-view — when the view exists only in the diff then returns an error in as-is mode',
    async ({ callTool, expect }) => {
      const result = await callTool('render-view', {
        viewId: 'flow',
        project: 'default',
        diffId: 'rfc',
        mode: 'as-is',
      })
      expect(result.isError).toBe(true)
    },
  )

  itDiffOnlyView(
    'render-view — when the view exists only in the diff then renders it in to-be mode',
    async ({ callTool, expect }) => {
      const result = await callTool('render-view', {
        viewId: 'flow',
        project: 'default',
        diffId: 'rfc',
        mode: 'to-be',
      })
      expect(result.isError).not.toBe(true)
    },
  )
})
