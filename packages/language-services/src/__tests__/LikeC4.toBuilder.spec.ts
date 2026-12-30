import { join } from 'node:path'
import { vol } from 'memfs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fromSource, writeDSL } from '../node/index'

vi.mock('node:fs')
vi.mock('node:fs/promises')

const sampleSource = `
  specification {
    element actor {
      style {
        shape person
      }
    }
    element system
    element component
  }
  model {
    customer = actor 'Customer'
    cloud = system {
      backend = component
      frontend = component
    }
    customer -> cloud.frontend
    cloud.frontend -> cloud.backend
  }
  views {
    view index {
      include *
    }
  }
`

describe('LikeC4.toBuilder / toDSL / writeDSL', () => {
  it('exposes the parsed model via parsedModel()', async () => {
    const likec4 = await fromSource(sampleSource)
    const parsed = await likec4.parsedModel()

    expect(parsed.element('cloud').id).toBe('cloud')
    expect(parsed.element('cloud.frontend').kind).toBe('component')
    // Views are present in the parsed data (pre-compute) — visible via $data
    expect(Object.keys(parsed.$data.views)).toContain('index')
  })

  it('seeds Builder.fromParsed via toBuilder() and lets us enrich the model', async () => {
    const likec4 = await fromSource(sampleSource)
    // The returned builder is `Builder<AnyTypes>` because element kinds are only
    // known at runtime. Callers who know their spec statically can cast — here we
    // cast via `as any` to get access to builder methods for system/component.
    const builder = await likec4.toBuilder() as any

    const enriched = builder
      .model(({ system, component }: any, _: any) =>
        _(
          system('monitoring').with(
            component('grafana'),
            component('prometheus'),
          ),
        )
      )
      .views(({ view, $include }: any, _: any) =>
        _(
          view('monitoring', 'Monitoring').with(
            $include('monitoring.*'),
          ),
        )
      )
      .toLikeC4Model()

    // Seeded FQNs from the loaded DSL aren't in the static type set, but exist
    // at runtime — `findElement` returns nullable and works for both.
    expect(enriched.findElement('cloud' as never)?.id).toBe('cloud')
    expect(enriched.findElement('cloud.frontend' as never)?.id).toBe('cloud.frontend')
    expect(enriched.element('monitoring').id).toBe('monitoring')
    expect(enriched.element('monitoring.grafana').id).toBe('monitoring.grafana')
    expect(enriched.findView('index' as never)?.id).toBe('index')
    expect(enriched.view('monitoring').id).toBe('monitoring')
  })

  it('toBuilder() is editable by default — re-declaring a loaded element edits it', async () => {
    const likec4 = await fromSource(sampleSource)
    const builder = await likec4.toBuilder() as any

    const enriched = builder
      .model(({ component }: any, _: any) =>
        _(
          component('cloud.backend', { title: 'Patched backend' }),
        )
      )
      .toLikeC4Model()

    expect(enriched.element('cloud.backend').title).toBe('Patched backend')
  })

  it('toBuilder("strict") throws when re-declaring a loaded element', async () => {
    const likec4 = await fromSource(sampleSource)
    const builder = await likec4.toBuilder('strict') as any

    expect(() =>
      builder.model(({ component }: any, _: any) =>
        _(
          component('cloud.backend', { title: 'Patched backend' }),
        )
      )
    ).toThrow(/already exists/)
  })

  it('toTypedBuilder() returns a typed builder when the spec is a subset of the loaded model', async () => {
    const likec4 = await fromSource(sampleSource)
    const builder = await likec4.toTypedBuilder({
      specification: {
        elements: ['actor', 'system', 'component'],
      },
    })

    // `system` / `component` are statically known here — no `as any` needed.
    const enriched = builder
      .model(({ system, component }, _) =>
        _(
          system('monitoring').with(
            component('grafana'),
          ),
        )
      )
      .toLikeC4Model()

    expect(enriched.element('monitoring.grafana').id).toBe('monitoring.grafana')
  })

  it('toTypedBuilder() allows the loaded model to have extra kinds (subset semantics)', async () => {
    const likec4 = await fromSource(sampleSource)
    // Declare only `system` — the loaded model also has `actor` and `component`.
    await expect(likec4.toTypedBuilder({ specification: { elements: ['system'] } }))
      .resolves.toBeDefined()
  })

  it('toTypedBuilder() throws when declaring a kind absent from the loaded model', async () => {
    const likec4 = await fromSource(sampleSource)
    await expect(
      likec4.toTypedBuilder({
        specification: {
          elements: ['actor', 'system', 'component', 'database'],
        },
      }),
    ).rejects.toThrow(/element kind "database"/)
  })

  describe('relating new elements to existing ones (review comment 3)', () => {
    it('relates a new Builder element to an element loaded from the DSL', async () => {
      const likec4 = await fromSource(sampleSource)
      const updated = (await likec4.toBuilder())
        // loose builder → helpers are `any` (existing FQNs aren't in the type set)
        .model(({ system, relTo }: any, _: any) =>
          _(
            // `cloud.backend` is an existing element loaded from the DSL — it is
            // not in the static type set, but referencing it as a string works
            // and is validated against the seeded model at build time.
            system('monitoring').with(
              relTo('cloud.backend', 'observes'),
            ),
          )
        )
        .build()

      const rel = Object.values(updated.relations).find(r => (r as { title?: string }).title === 'observes')
      expect(rel, 'relation between new element and seeded element').toBeDefined()
      expect(rel?.source).toMatchObject({ model: 'monitoring' })
      expect(rel?.target).toMatchObject({ model: 'cloud.backend' })
    })

    it('rejects a relationship to a non-existing element', async () => {
      const likec4 = await fromSource(sampleSource)
      const builder = await likec4.toBuilder()
      expect(() =>
        builder.model(({ system, relTo }: any, _: any) =>
          _(
            system('monitoring').with(
              relTo('cloud.does-not-exist'),
            ),
          )
        )
      ).toThrow(/not found/)
    })
  })

  describe('finding and patching existing elements (review comment 2)', () => {
    it('walks existing elements via the computed model', async () => {
      const likec4 = await fromSource(sampleSource)
      const model = await likec4.computedModel()
      const ids = [...model.elements()].map(e => e.id)
      expect(ids).toEqual(
        expect.arrayContaining(['customer', 'cloud', 'cloud.backend', 'cloud.frontend']),
      )
    })

    it('editable mode REPLACES properties — unspecified props reset to defaults', async () => {
      const likec4 = await fromSource(sampleSource)
      const updated = (await likec4.toBuilder())
        .model(({ actor }: any, _: any) =>
          _(
            actor('customer', { metadata: { team: 'platform' } }),
          )
        )
        .build()

      // the metadata patch is applied...
      expect(updated.elements['customer']?.metadata).toEqual({ team: 'platform' })
      // ...but the original title `Customer` is gone — replaced by the FQN default.
      expect(updated.elements['customer']?.title).toBe('customer')
    })

    it('preserves other properties by reading the existing element and spreading its props', async () => {
      const likec4 = await fromSource(sampleSource)
      const existing = (await likec4.parsedModel()).element('customer')
      const updated = (await likec4.toBuilder())
        .model(({ actor }: any, _: any) =>
          _(
            actor('customer', {
              title: existing.title, // keep what you are not changing
              metadata: { team: 'platform' }, // add / patch
            }),
          )
        )
        .build()

      expect(updated.elements['customer']?.title).toBe('Customer')
      expect(updated.elements['customer']?.metadata).toEqual({ team: 'platform' })
    })
  })

  it('renders the parsed model back to DSL via toDSL()', async () => {
    const likec4 = await fromSource(sampleSource)
    const dsl = await likec4.toDSL()

    expect(dsl).toContain('specification')
    expect(dsl).toContain('actor')
    expect(dsl).toContain('component')
    expect(dsl).toContain('cloud')
    expect(dsl).toContain('customer')
  })

  it('round-trips: toDSL() output is parseable as a new workspace', async () => {
    const likec4 = await fromSource(sampleSource)
    const dsl = await likec4.toDSL()

    const reloaded = await fromSource(dsl, { throwIfInvalid: true })
    expect(reloaded.hasErrors()).toBe(false)

    const reloadedModel = await reloaded.computedModel()
    expect(reloadedModel.element('cloud.frontend').id).toBe('cloud.frontend')
    expect(reloadedModel.view('index').id).toBe('index')
  })

  it('round-trips backslashes and quotes in generated strings', async () => {
    const source = String.raw`
      specification {
        element system
      }
      model {
        a = system 'C:\\Program Files\\App\\' {
          technology 'regex \\d+ isn\'t \\n'
          description '''
            Run C:\\tools\\run.bat
          '''
        }
        b = system 'B'
      }
    `
    const original = (await fromSource(source, { throwIfInvalid: true })).syncComputedModel().element('a')
    expect(original.title).toBe('C:\\Program Files\\App\\')

    const dsl = await (await fromSource(source)).toDSL()
    const reloaded = (await fromSource(dsl, { throwIfInvalid: true })).syncComputedModel()
    const a = reloaded.element('a')

    expect(a.title).toBe(original.title)
    expect(a.technology).toBe(original.technology)
    expect(a.description.$source).toEqual(original.description.$source)
    expect(reloaded.element('b').title).toBe('B')
  })

  it('round-trips the properties of relationship kinds', async () => {
    const source = `
      specification {
        element system
        tag internal
        relationship async {
          #internal
          title 'publishes to'
          description 'Events sent through Kafka'
          technology 'Kafka'
          link https://kafka.apache.org 'Kafka'
          line dotted
          multiple true
        }
      }
      model {
        a = system
        b = system
        a -[async]-> b
        a -[async]-> b 'orders'
      }
      views {
        view index {
          include *
        }
      }
    `
    const original = (await fromSource(source, { throwIfInvalid: true })).syncComputedModel()

    const dsl = await (await fromSource(source)).toDSL()
    const reloaded = (await fromSource(dsl, { throwIfInvalid: true })).syncComputedModel()

    expect(reloaded.$data.specification.relationships).toEqual(original.$data.specification.relationships)
    const labels = [...reloaded.view('index').edges()].map(e => e.label)
    expect(labels).toEqual([...original.view('index').edges()].map(e => e.label))
    expect(labels).toHaveLength(2)
  })

  it('round-trips tags without a color', async () => {
    const source = `
      specification {
        element system
        tag v1
        tag v2
        tag v3
        tag v10
        tag brand {
          color #FFC107
        }
        tag cold {
          color blue
        }
      }
      model {
        a = system {
          #v1, #brand
        }
      }
    `
    const original = await (await fromSource(source, { throwIfInvalid: true })).parsedModel()

    const dsl = await (await fromSource(source)).toDSL()
    const reloaded = await (await fromSource(dsl, { throwIfInvalid: true })).parsedModel()

    expect(reloaded.specification.tags).toEqual(original.specification.tags)
  })

  it('round-trips the metadata of element kinds', async () => {
    const source = `
      specification {
        element queue {
          metadata {
            module 'terraform-aws-sqs'
          }
        }
      }
      model {
        orders = queue 'Orders' {
          metadata {
            owner 'payments'
          }
        }
        events = queue 'Events' {
          metadata {
            module 'custom-module'
          }
        }
      }
    `
    const dsl = await (await fromSource(source)).toDSL()
    // The inherited value is written once, on the kind
    expect(dsl.match(/module 'terraform-aws-sqs'/g)).toHaveLength(1)

    const reloaded = (await fromSource(dsl, { throwIfInvalid: true })).syncComputedModel()
    expect(reloaded.$data.specification.elements['queue']?.metadata).toEqual({ module: 'terraform-aws-sqs' })
    expect(reloaded.element('orders').$element.metadata).toEqual({ module: 'terraform-aws-sqs', owner: 'payments' })
    expect(reloaded.element('events').$element.metadata).toEqual({ module: 'custom-module' })
  })

  it('round-trips backward steps of dynamic views', async () => {
    const source = `
      specification {
        element system
        relationship async
      }
      model {
        ui = system
        api = system
        db = system
      }
      views {
        dynamic view index {
          ui -> api 'requests'
          ui <- api 'responds' {
            color gray
          }
          ui
            -> api
            -[async]-> db 'reads'
            -> api 'rows'
            -[async]-> ui 'page'
          parallel {
            api <- db 'notifies'
            ui -> api
          }
        }
      }
    `
    const edgesOf = async (dsl: string) => {
      const model = (await fromSource(dsl, { throwIfInvalid: true })).syncComputedModel()
      return [...model.view('index').edges()].map(({ $edge }) => {
        const { source, target, dir, label, kind, color } = $edge
        return { source, target, dir, label, kind, color }
      })
    }

    const dsl = await (await fromSource(source)).toDSL()
    const edges = await edgesOf(dsl)

    expect(edges).toEqual(await edgesOf(source))
    expect(edges.filter(e => e.dir === 'back')).toHaveLength(4)
  })

  it('round-trips properties overridden in view predicates', async () => {
    const source = `
      specification {
        element system
        relationship async
      }
      model {
        a = system
        b = system
        a -[async]-> b 'publishes'
        a -> b 'calls'
        b -> a 'replies'
      }
      views {
        view index {
          include
            a,
            b with {
              technology 'Go'
            }
          include
            a -> b with {
              technology 'HTTP'
              multiple true
            },
            b -> a where kind is not async with {
              technology 'gRPC'
            }
        }
      }
    `
    const viewOf = async (dsl: string) => {
      const view = (await fromSource(dsl, { throwIfInvalid: true })).syncComputedModel().view('index')
      return {
        nodes: [...view.nodes()].map(n => [n.id, n.technology]),
        edges: [...view.edges()].map(e => [e.source.id, e.target.id, e.label, e.technology]),
      }
    }

    const view = await viewOf(await (await fromSource(source)).toDSL())

    expect(view).toEqual(await viewOf(source))
    expect(view.nodes).toContainEqual(['b', 'Go'])
    expect(view.edges.map(([, , , technology]) => technology).sort()).toEqual(['HTTP', 'HTTP', 'gRPC'])
  })

  it('round-trips compoundSep with an unset nodeSep', async () => {
    const source = `
      specification {
        element system
      }
      model {
        a = system 'A'
      }
      views {
        view index {
          include *
          autoLayout TopBottom 120 0 150
        }
      }
    `
    const original = (await fromSource(source, { throwIfInvalid: true })).syncComputedModel()
    expect(original.view('index').$view.autoLayout).toEqual({ direction: 'TB', rankSep: 120, compoundSep: 150 })

    const dsl = await (await fromSource(source)).toDSL()
    expect(dsl).toContain('autoLayout TopBottom 120 0 150')
    const reloaded = (await fromSource(dsl, { throwIfInvalid: true })).syncComputedModel()
    expect(reloaded.view('index').$view.autoLayout).toEqual(original.view('index').$view.autoLayout)
  })

  it('round-trips references to elements inside deployed instances', async () => {
    const source = `
      specification {
        element system
        element component
        deploymentNode node
      }
      model {
        cloud = system {
          app = component {
            api = component {
              v1 = component
            }
            ui = component
          }
        }
      }
      deployment {
        node prod {
          app = instanceOf cloud.app
          cloud = instanceOf cloud
          app.ui -> cloud.app.api 'calls'
        }
      }
      views {
        deployment view index {
          include prod.**
          style prod.app.api {
            color red
          }
        }
      }
    `
    const relationsOf = async (dsl: string) => {
      const { $data } = await (await fromSource(dsl, { throwIfInvalid: true })).parsedModel()
      return Object.values($data.deployments.relations).map(({ source, target, title }) => ({ source, target, title }))
    }

    const dsl = await (await fromSource(source)).toDSL()

    expect(dsl).toContain('style prod.app.api {')
    expect(await relationsOf(dsl)).toEqual(await relationsOf(source))
  })

  describe('writeDSL', () => {
    beforeEach(() => {
      vol.reset()
    })

    it('writes the DSL to a file on disk', async () => {
      const tmpDir = '/tmp/likec4-writeDSL-test'
      vol.mkdirSync(tmpDir, { recursive: true })

      const likec4 = await fromSource(sampleSource)
      const written = await writeDSL(likec4, tmpDir)

      expect(written).toBe(join(tmpDir, 'model.c4'))
      const contents = vol.readFileSync(written, 'utf-8') as string
      expect(contents).toContain('specification')
      expect(contents).toContain('cloud')
    })

    it('honors a custom fileName', async () => {
      const tmpDir = '/tmp/likec4-writeDSL-custom'
      vol.mkdirSync(tmpDir, { recursive: true }) // dir already in fresh vol from beforeEach

      const likec4 = await fromSource(sampleSource)
      const written = await writeDSL(likec4, tmpDir, { fileName: 'snapshot.c4' })

      expect(written).toBe(join(tmpDir, 'snapshot.c4'))
    })
  })
})
