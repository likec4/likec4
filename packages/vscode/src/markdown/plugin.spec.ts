import type { LayoutedLikeC4ModelData } from '@likec4/core/types'
import type { FetchProjects } from '@likec4/language-server/protocol'
import type { MarkdownRpc } from './models.ts'
import { ProjectId } from '@likec4/core/types'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { type Renderer, createPlugin } from './plugin.ts'

const shop = ProjectId('shop')
const ops = ProjectId('ops')

function project(id: string, folder = `file:///ws/${id}`): [ProjectId, FetchProjects.Res['projects'][ProjectId]] {
  return [ProjectId(id), {
    folder,
    path: folder.replace(/^file:\/\//, ''),
    config: { name: id },
    docs: [`${folder}/model.c4`],
  }]
}

function projects(...ids: string[]): FetchProjects.Res['projects'] {
  return Object.fromEntries(ids.map(id => project(id)))
}

function model(views: Record<string, { title: string }> | string = 'ok'): { model: LayoutedLikeC4ModelData } {
  return {
    model: {
      views: typeof views === 'string' ? { index: { title: views } } : views,
    } as unknown as LayoutedLikeC4ModelData,
  }
}

function fence(content = 'index', info = 'likec4-view') {
  return { type: 'fence', markup: '```', info, content }
}

function setup(options: {
  uri?: string
  currentDocument?: unknown
  projects?: FetchProjects.Res['projects']
  modelData?: { model: LayoutedLikeC4ModelData | null }
} = {}) {
  const uri = options.uri ?? 'file:///ws/README.md'
  let doc: { version: number } | undefined = { version: 1 }
  const host = {
    enabled: () => true,
    document: (target: string) => (target === uri ? doc : undefined),
    refresh: vi.fn<(reason?: 'retry') => void>(),
  }
  const rpc = {
    fetchProjects: vi.fn<MarkdownRpc['fetchProjects']>().mockResolvedValue(
      options.projects ?? Object.fromEntries([project('shop', 'file:///ws')]),
    ),
    fetchLayoutedModel: vi.fn<MarkdownRpc['fetchLayoutedModel']>().mockResolvedValue(
      options.modelData ?? model('</script>'),
    ),
  }
  const renderer: Renderer = {
    rules: { fence: (tokens, i) => 'language-' + tokens[i]!.info },
    renderToken: () => '',
    render(tokens, renderOptions, env) {
      return tokens.map((_, i) => this.rules.fence!(tokens, i, renderOptions, env, this)).join('')
    },
  }
  createPlugin(rpc, host)({ renderer })
  const render = (tokens = [fence()]) =>
    renderer.render(tokens, {}, { currentDocument: options.currentDocument ?? uri })
  const reopen = () => {
    doc = { version: 1 }
  }
  return { doc: () => doc!, reopen, host, rpc, render }
}

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

describe('Markdown preview', () => {
  it('loads only once for multiple references to the same project, even across renders', async () => {
    const { render, host, rpc } = setup()
    const tokens = [fence(), fence('index', 'likec4-view project=shop browser=false dynamic-variant=sequence')]
    const loading = render(tokens)
    expect(loading).toContain('Loading')
    expect(loading).toContain('data-likec4-loading')
    expect(loading).toContain('class="likec4-loading-hint"')
    expect(loading).toContain('Markdown: Refresh Preview')
    render(tokens)
    await vi.advanceTimersByTimeAsync(0)
    expect(host.refresh).toHaveBeenCalledOnce()

    const html = render(tokens)
    expect(html.match(/class="likec4-view"/g)).toHaveLength(2)
    expect(html.match(/application\/json/g)).toHaveLength(1)
    expect(html).toContain('data-model="likec4-model-shop" data-view="index" data-browser="true" data-scheme="auto"')
    expect(html).not.toContain('data-variant="diagram"')
    expect(html).toContain('data-browser="false" data-variant="sequence"')
    expect(html).toContain('\\u003c/script\\u003e')
    await vi.runAllTimersAsync()
    expect(host.refresh).toHaveBeenCalledExactlyOnceWith()
    expect(rpc.fetchProjects).toHaveBeenCalledOnce()
    expect(rpc.fetchLayoutedModel).toHaveBeenCalledExactlyOnceWith(shop)
  })

  it('publishes immediately when layout finishes and retries once only if no re-render occurs', async () => {
    const { render, host } = setup()
    render()
    await vi.advanceTimersByTimeAsync(0)
    expect(host.refresh).toHaveBeenCalledExactlyOnceWith()
    await vi.advanceTimersByTimeAsync(999)
    expect(host.refresh).toHaveBeenCalledExactlyOnceWith()
    await vi.advanceTimersByTimeAsync(1)
    expect(host.refresh).toHaveBeenCalledTimes(2)
    expect(host.refresh).toHaveBeenNthCalledWith(2, 'retry')
    await vi.runAllTimersAsync()
    expect(host.refresh).toHaveBeenCalledTimes(2)
  })

  it('does not let an intermediate loading render suppress the fallback retry', async () => {
    const { render, host, rpc } = setup()
    const pending = Promise.withResolvers<{ model: LayoutedLikeC4ModelData | null }>()
    rpc.fetchLayoutedModel.mockReturnValueOnce(pending.promise)
    expect(render()).toContain('data-likec4-loading')
    await vi.advanceTimersByTimeAsync(0)
    expect(render()).toContain('data-likec4-loading')
    expect(host.refresh).not.toHaveBeenCalled()

    pending.resolve(model('ok'))
    await vi.advanceTimersByTimeAsync(0)
    expect(host.refresh).toHaveBeenCalledOnce()
    await vi.advanceTimersByTimeAsync(1_000)
    expect(host.refresh).toHaveBeenCalledTimes(2)
    expect(render()).toContain('class="likec4-view"')
  })

  it('cancels fallback retry immediately when refresh renders synchronously', async () => {
    const { render, host } = setup()
    host.refresh.mockImplementation(() => {
      render()
    })
    render()
    await vi.advanceTimersByTimeAsync(0)
    expect(host.refresh).toHaveBeenCalledOnce()
    await vi.runAllTimersAsync()
    expect(host.refresh).toHaveBeenCalledExactlyOnceWith()
  })

  it('cancels pending fallback retry when blocks are removed or disabled', async () => {
    const first = setup()
    first.render()
    await vi.advanceTimersByTimeAsync(0)
    expect(first.host.refresh).toHaveBeenCalledExactlyOnceWith()
    first.render([])
    await vi.runAllTimersAsync()
    expect(first.host.refresh).toHaveBeenCalledExactlyOnceWith()

    const second = setup()
    second.render()
    await vi.advanceTimersByTimeAsync(0)
    expect(second.host.refresh).toHaveBeenCalledExactlyOnceWith()
    second.host.enabled = () => false
    await vi.runAllTimersAsync()
    expect(second.host.refresh).toHaveBeenCalledExactlyOnceWith()
  })

  it('delegates ordinary and disabled fences without fetching', () => {
    const { render, host, rpc } = setup()
    expect(render([fence('index', 'mermaid')])).toContain('language-mermaid')
    const invalid = render([fence('index\nsecond')])
    expect(invalid).toContain('must contain exactly one line')
    expect(invalid).not.toContain('likec4-loading-hint')
    expect(invalid).not.toContain('data-likec4-loading')
    host.enabled = () => false
    expect(render()).toContain('language-likec4-view')
    expect(rpc.fetchProjects).not.toHaveBeenCalled()
  })

  it('clears cached preview state when disabled or emptied and reloads cleanly when restored', async () => {
    const { render, host, rpc } = setup()
    render()
    await vi.advanceTimersByTimeAsync(0)
    expect(render()).toContain('class="likec4-view"')
    expect(rpc.fetchProjects).toHaveBeenCalledOnce()

    host.enabled = () => false
    expect(render()).toContain('language-likec4-view')
    host.enabled = () => true
    expect(render()).toContain('data-likec4-loading')
    await vi.advanceTimersByTimeAsync(0)
    expect(render()).toContain('class="likec4-view"')
    expect(rpc.fetchProjects).toHaveBeenCalledTimes(2)

    render([])
    expect(render()).toContain('data-likec4-loading')
    await vi.advanceTimersByTimeAsync(0)
    expect(render()).toContain('class="likec4-view"')
    expect(rpc.fetchProjects).toHaveBeenCalledTimes(3)
  })

  it('forgets removed blocks and ignores late results', async () => {
    const { render, host, rpc } = setup()
    render()
    render([])
    render()
    await vi.advanceTimersByTimeAsync(0)
    expect(host.refresh).toHaveBeenCalledOnce()
    expect(rpc.fetchProjects).toHaveBeenCalledTimes(2)
    expect(render([fence('missing')])).toContain('not found')
    await vi.runAllTimersAsync()
    expect(host.refresh).toHaveBeenCalledOnce()
  })

  it.each([
    {
      name: 'project discovery rejection',
      token: fence(),
      mock: (rpc: ReturnType<typeof setup>['rpc']) => rpc.fetchProjects.mockRejectedValueOnce(new Error('<failure>')),
      expectedHtml: '&lt;failure&gt;',
      expectedLayouts: 0,
    },
    {
      name: 'missing project reference',
      token: fence('index', 'likec4-view project=missing'),
      expectedHtml: 'LikeC4 project &quot;missing&quot; not found.',
      expectedLayouts: 0,
    },
    {
      name: 'null layouted model',
      token: fence(),
      mock: (rpc: ReturnType<typeof setup>['rpc']) => rpc.fetchLayoutedModel.mockResolvedValueOnce({ model: null }),
      expectedHtml: 'Could not load LikeC4 project &quot;shop&quot;.',
      expectedLayouts: 1,
    },
    {
      name: 'layouted model rejection',
      token: fence(),
      mock: (rpc: ReturnType<typeof setup>['rpc']) =>
        rpc.fetchLayoutedModel.mockRejectedValueOnce(new Error('layout crash')),
      expectedHtml: 'layout crash',
      expectedLayouts: 1,
    },
  ])(
    'preserves failed snapshot for $name across 10 prose edits without extra RPCs or refreshes',
    async ({ token, mock, expectedHtml, expectedLayouts }) => {
      const { doc, reopen, render, host, rpc } = setup()
      mock?.(rpc)

      render([token])
      await vi.advanceTimersByTimeAsync(0)
      expect(host.refresh).toHaveBeenCalledOnce()
      expect(render([token])).toContain(expectedHtml)
      await vi.runAllTimersAsync()
      expect(host.refresh).toHaveBeenCalledOnce()

      for (let i = 0; i < 10; i++) {
        doc().version++
        expect(render([token])).toContain(expectedHtml)
      }
      await vi.runAllTimersAsync()
      expect(rpc.fetchProjects).toHaveBeenCalledOnce()
      expect(rpc.fetchLayoutedModel).toHaveBeenCalledTimes(expectedLayouts)
      expect(host.refresh).toHaveBeenCalledOnce()

      // Closing and reopening the Markdown document creates a new TextDocument and reloads cleanly
      reopen()
      expect(render([token])).toContain('data-likec4-loading')
      await vi.advanceTimersByTimeAsync(0)
      expect(rpc.fetchProjects).toHaveBeenCalledTimes(2)
    },
  )

  it('recovers when a broken project reference is fixed and preserves valid/failed snapshots when adding references', async () => {
    const { doc, render, rpc } = setup({ projects: projects('shop', 'ops') })
    rpc.fetchLayoutedModel.mockImplementation(async (id) => model(`${id}-V1`))
    const shopBlock = fence('index', 'likec4-view project=shop')
    const missingBlock = fence('index', 'likec4-view project=missing')
    const opsBlock = fence('index', 'likec4-view project=ops')

    // Fixing a broken project reference loads the corrected project
    render([missingBlock])
    await vi.advanceTimersByTimeAsync(0)
    expect(render([missingBlock])).toContain('LikeC4 project &quot;missing&quot; not found.')
    render([shopBlock])
    await vi.advanceTimersByTimeAsync(0)
    expect(render([shopBlock])).toContain('"shop-V1"')
    expect(rpc.fetchLayoutedModel).toHaveBeenCalledExactlyOnceWith(shop)

    // Adding a missing block caches its failure alongside valid shop
    render([shopBlock, missingBlock])
    await vi.advanceTimersByTimeAsync(0)
    const partialHtml = render([shopBlock, missingBlock])
    expect(partialHtml).toContain('"shop-V1"')
    expect(partialHtml).toContain('LikeC4 project &quot;missing&quot; not found.')
    expect(rpc.fetchProjects).toHaveBeenCalledTimes(3)

    // Adding ops even after missing now exists fetches only ops while keeping both shop (valid) and missing (failed)
    rpc.fetchProjects.mockResolvedValue(projects('shop', 'missing', 'ops'))
    rpc.fetchLayoutedModel.mockImplementation(async (id) => model(`${id}-V2`))
    const whileAdding = render([shopBlock, missingBlock, opsBlock])
    expect(whileAdding).toContain('"shop-V1"')
    expect(whileAdding).toContain('LikeC4 project &quot;missing&quot; not found.')
    expect(whileAdding).toContain('data-likec4-loading')
    await vi.advanceTimersByTimeAsync(0)

    const afterAdd = render([shopBlock, missingBlock, opsBlock])
    expect(afterAdd).toContain('"shop-V1"')
    expect(afterAdd).toContain('LikeC4 project &quot;missing&quot; not found.')
    expect(afterAdd).toContain('"ops-V2"')
    expect(rpc.fetchLayoutedModel).toHaveBeenCalledTimes(2)
    expect(rpc.fetchLayoutedModel).toHaveBeenNthCalledWith(2, ops)

    // Removing missing leaves only cached snapshots; prose edits and option/view edits cause 0 RPCs
    doc().version++
    expect(render([shopBlock, opsBlock])).not.toContain('not found')
    const rethemed = render([fence('index', 'likec4-view project=shop color-scheme=dark'), opsBlock])
    expect(rethemed).toContain('data-scheme="dark"')
    await vi.advanceTimersByTimeAsync(0)
    expect(rpc.fetchProjects).toHaveBeenCalledTimes(4)
    expect(rpc.fetchLayoutedModel).toHaveBeenCalledTimes(2)
  })

  it('preserves failed snapshots from initial project discovery failure when adding a new reference', async () => {
    const { render, rpc } = setup({ projects: projects('shop', 'ops') })
    const shopBlock = fence('index', 'likec4-view project=shop')
    const opsBlock = fence('index', 'likec4-view project=ops')

    rpc.fetchProjects.mockRejectedValueOnce(new Error('discovery failed'))
    render([shopBlock])
    await vi.advanceTimersByTimeAsync(0)
    expect(render([shopBlock])).toContain('discovery failed')

    rpc.fetchLayoutedModel.mockResolvedValue(model('ops-V1'))
    render([shopBlock, opsBlock])
    await vi.advanceTimersByTimeAsync(0)

    const html = render([shopBlock, opsBlock])
    expect(html).toContain('discovery failed')
    expect(html).toContain('"ops-V1"')
    expect(rpc.fetchLayoutedModel).toHaveBeenCalledExactlyOnceWith(ops)
  })

  it('shares failed model snapshots across aliases resolving to the same project', async () => {
    const { render, rpc } = setup()
    const explicitBlock = fence('index', 'likec4-view project=shop')
    const implicitBlock = fence()

    rpc.fetchLayoutedModel
      .mockResolvedValueOnce({ model: null })
      .mockResolvedValue(model('recovered'))

    render([explicitBlock])
    await vi.advanceTimersByTimeAsync(0)
    expect(render([explicitBlock])).toContain('Could not load LikeC4 project &quot;shop&quot;.')

    render([explicitBlock, implicitBlock])
    await vi.advanceTimersByTimeAsync(0)

    const html = render([explicitBlock, implicitBlock])
    expect(html.match(/Could not load LikeC4 project &quot;shop&quot;\./g)).toHaveLength(2)
    expect(html).not.toContain('class="likec4-view"')
    expect(html).not.toContain('"recovered"')
    expect(rpc.fetchLayoutedModel).toHaveBeenCalledExactlyOnceWith(shop)
  })

  it('preserves valid cached snapshots if project discovery fails when adding another reference', async () => {
    const { render, rpc } = setup()
    const shopBlock = fence('index', 'likec4-view project=shop')
    const opsBlock = fence('index', 'likec4-view project=ops')

    render([shopBlock])
    await vi.advanceTimersByTimeAsync(0)
    expect(render([shopBlock])).toContain('class="likec4-view"')

    rpc.fetchProjects.mockRejectedValueOnce(new Error('temporary error'))
    render([shopBlock, opsBlock])
    await vi.advanceTimersByTimeAsync(0)
    const afterError = render([shopBlock, opsBlock])
    expect(afterError).toContain('class="likec4-view"')
    expect(afterError).toContain('temporary error')
    expect(rpc.fetchLayoutedModel).toHaveBeenCalledTimes(1)
  })

  it('resolves numeric project names, underscore view ids, and escapes notices and attributes', async () => {
    const numShop = ProjectId('123shop')
    const { render, rpc } = setup({
      projects: projects('123shop'),
      modelData: model({ _index: { title: 'Underscore' }, 'view"x': { title: 'Quoted' } }),
    })
    const tokens = [
      fence('_index', 'likec4-view project=123shop'),
      fence('view"x', 'likec4-view project=123shop'),
      fence('index', 'likec4-view project=bad.project'),
      fence('a/b', 'likec4-view project=123shop'),
    ]
    expect(render(tokens)).toContain('data-likec4-loading')
    await vi.advanceTimersByTimeAsync(0)

    const html = render(tokens)
    expect(html).toContain('data-model="likec4-model-123shop" data-view="_index"')
    expect(html).toContain('data-view="view&quot;x"')
    expect(html).toContain('LikeC4 project &quot;bad.project&quot; not found.')
    expect(html).toContain('View &quot;a/b&quot; not found in &quot;123shop&quot;.')
    expect(rpc.fetchLayoutedModel).toHaveBeenCalledExactlyOnceWith(numShop)
  })

  it('matches virtual documents preserving query and fragment URIs', async () => {
    const virtualUri = 'git:/ws/README.md?%7B%22ref%22%3A%22HEAD%22%7D#top'
    const { render } = setup({
      uri: virtualUri,
      projects: Object.fromEntries([project('shop', 'git:/ws')]),
      modelData: model('Git Snapshot'),
      currentDocument: {
        scheme: 'git',
        authority: '',
        path: '/ws/README.md',
        query: '{"ref":"HEAD"}',
        fragment: 'top',
      },
    })
    expect(render()).toContain('data-likec4-loading')
    await vi.advanceTimersByTimeAsync(0)
    expect(render()).toContain('data-model="likec4-model-shop" data-view="index"')
  })
})
