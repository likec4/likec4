import type { CustomColor, Tag } from '@likec4/core/types'
import type { schemas } from '../schemas'
import { assignTagColors } from '@likec4/core/styles'
import { describe, expect, it } from 'vitest'
import { fresh, materialize } from './base'
import { specification } from './specification'

function render(ctx: schemas.specification.Input): string {
  return materialize(
    specification()(fresh(ctx)),
  )
}

const emptySpec = {
  // elements: {} as Record<string, Partial<ElementSpecification>>,
  // deployments: {} as Record<string, Partial<ElementSpecification>>,
  // relationships: {} as Record<string, Partial<RelationshipSpecification>>,
  // tags: {} as Record<string, TagSpecification>,
}

describe('printSpecification', () => {
  it('outputs specification block with no content for empty spec', () => {
    const output = render({})
    expect(output).toBe('')
  })

  it('prints element kinds without body when no props', () => {
    const output = render({
      elements: { person: {}, system: {} },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element person
        element system
      }"
    `)
  })

  it('prints element kinds with style body', () => {
    const output = render({
      ...emptySpec,
      elements: {
        person: { style: { shape: 'person' } },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element person {
          style {
            shape person
          }
        }
      }"
    `)
  })

  it('prints element kind with title, notation, description, technology', () => {
    const output = render({
      ...emptySpec,
      elements: {
        system: {
          title: 'My System',
          notation: 'S',
          description: { txt: 'A system' },
          technology: 'Java',
        },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element system {
          title 'My System'
          description '
            A system
          '
          technology 'Java'
          notation 'S'
        }
      }"
    `)
  })

  it('prints element kind metadata', () => {
    const output = render({
      ...emptySpec,
      elements: {
        queue: {
          metadata: {
            module: 'terraform-aws-sqs',
            regions: ['eu-west-1', 'us-east-1'],
          },
        },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element queue {
          metadata {
            module 'terraform-aws-sqs'
            regions [
              'eu-west-1',
              'us-east-1'
            ]
          }
        }
      }"
    `)
  })

  it('leaves metadata out of deployment node kinds', () => {
    const output = render({
      deployments: {
        vm: {
          technology: 'EC2',
          metadata: { module: 'terraform-aws-ec2' },
        },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        deploymentNode vm {
          technology 'EC2'
        }
      }"
    `)
  })

  it.todo('prints deployment node kinds')

  it('prints relationship kinds without body', () => {
    expect(render({
      ...emptySpec,
      relationships: { async: {}, sync: {} },
    })).toMatchInlineSnapshot(`
      "specification {
        relationship async
        relationship sync
      }"
    `)
  })

  it('prints relationship kinds with props', () => {
    expect(
      render({
        relationships: {
          likes: {},
          async: {
            technology: 'HTTP',
            head: 'diamond',
            tail: 'vee',
            color: 'amber',
            line: 'dotted',
          },
        },
      }),
    ).toMatchInlineSnapshot(`
      "specification {
        relationship likes
        relationship async {
          technology 'HTTP'
          color amber
          line dotted
          head diamond
          tail vee
        }
      }"
    `)
  })

  it('prints relationship kinds with tags, texts, links and multiple', () => {
    expect(
      render({
        relationships: {
          async: {
            tags: ['internal'],
            title: 'publishes to',
            description: { md: 'Uses **Kafka**' },
            technology: 'Kafka',
            notation: 'Event',
            links: [{ url: 'https://kafka.apache.org', title: 'Kafka' }],
            line: 'dotted',
            multiple: true,
          },
        },
      }),
    ).toMatchInlineSnapshot(`
      "specification {
        relationship async {
          #internal
          title 'publishes to'
          description '''
            Uses **Kafka**
          '''
          technology 'Kafka'
          notation 'Event'
          link https://kafka.apache.org 'Kafka'
          line dotted
          multiple true
        }
      }"
    `)
  })

  it('prints element kind with tags and links', () => {
    const output = render({
      elements: {
        service: {
          tags: ['internal', 'v2'] as Tag[],
          links: [{ url: 'https://example.com', title: 'Docs' }],
        },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element service {
          #internal, #v2
          link https://example.com 'Docs'
        }
      }"
    `)
  })

  it('prints single tag', () => {
    const output = render({
      tags: { internal: { color: '#AAA' } },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        tag internal {
          color #AAA
        }
      }"
    `)
  })

  it('prints multiple tags', () => {
    const output = render({
      tags: {
        internal: { color: '#AAA' },
        deprecated: {},
        experimental: { color: '#FFC107' },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        tag internal {
          color #AAA
        }
        tag deprecated
        tag experimental {
          color #FFC107
        }
      }"
    `)
  })

  it('omits tag colors assigned by default', () => {
    const tags = assignTagColors({
      v10: {},
      v2: {},
      v1: {},
      blue: { color: 'blue' },
      v3: {},
      brand: { color: '#FFC107' },
    })
    const output = render({ tags })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        tag blue {
          color blue
        }
        tag brand {
          color #FFC107
        }
        tag v1
        tag v2
        tag v3
        tag v10
      }"
    `)
  })

  it('never prints assigned colors that DSL has no name for', () => {
    const loaded = assignTagColors({ internal: {}, external: {} })
    const output = render({ tags: assignTagColors({ ...loaded, added: {} }) })
    expect(output).not.toContain('color')
  })

  it('keeps tag colors named like an assigned one when they are custom colors', () => {
    const tags = assignTagColors({ hot: { color: 'pink' as CustomColor }, cold: {} })
    const output = render({ tags, customColors: { pink: {} } })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        tag cold
        tag hot {
          color pink
        }
      }"
    `)
  })

  it('keeps all tag colors when some tags have none', () => {
    const output = render({ tags: { api: {}, beta: {}, critical: { color: 'blue' } } })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        tag api
        tag beta
        tag critical {
          color blue
        }
      }"
    `)
  })

  it('prints elements, relationships and tags together separated by blank lines', () => {
    const output = render({
      ...emptySpec,
      elements: { person: {}, system: {} },
      relationships: { async: {}, sync: {} },
      tags: ['internal'],
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element person
        element system
        
        relationship async
        relationship sync
        
        tag internal
      }"
    `)
  })

  it('prints element kind with summary as txt', () => {
    const output = render({
      ...emptySpec,
      elements: {
        service: {
          summary: { txt: 'A brief summary' },
        },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element service {
          summary '
            A brief summary
          '
        }
      }"
    `)
  })

  it('prints element kind with summary as markdown', () => {
    const output = render({
      ...emptySpec,
      elements: {
        service: {
          summary: { md: 'A **bold** summary' },
        },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element service {
          summary '''
            A **bold** summary
          '''
        }
      }"
    `)
  })

  it('prints element kind with description as markdown', () => {
    const output = render({
      ...emptySpec,
      elements: {
        service: {
          description: { md: 'This is **important**' },
        },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element service {
          description '''
            This is **important**
          '''
        }
      }"
    `)
  })

  it('prints element kind with multiple style properties', () => {
    const output = render({
      ...emptySpec,
      elements: {
        service: {
          style: {
            shape: 'rectangle',
            color: 'blue',
            border: 'dashed',
            opacity: 80,
          },
        },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element service {
          style {
            shape rectangle
            color blue
            border dashed
            opacity 80%
          }
        }
      }"
    `)
  })

  it('prints element kind with icon style properties', () => {
    expect(render({
      elements: {
        service: {
          style: {
            icon: 'mdi:server',
            iconColor: 'green',
            iconSize: 'xl',
            iconPosition: 'top',
          },
        },
      },
    })).toMatchInlineSnapshot(`
      "specification {
        element service {
          style {
            icon mdi:server
            iconColor green
            iconSize xl
            iconPosition top
          }
        }
      }"
    `)
  })

  it('prints element kind with size, padding, textSize, multiple', () => {
    const output = render({
      ...emptySpec,
      elements: {
        service: {
          style: {
            size: 'lg',
            padding: 'sm',
            textSize: 'xs',
            multiple: true,
          },
        },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element service {
          style {
            size lg
            padding sm
            textSize xs
            multiple true
          }
        }
      }"
    `)
  })

  it('prints element kind with sizing', () => {
    const output = render({
      ...emptySpec,
      elements: {
        service: {
          style: {
            size: 'md',
            sizing: 'fixed',
          },
        },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element service {
          style {
            size md
            sizing fixed
          }
        }
      }"
    `)
  })

  it('prints element kind with multiple links', () => {
    const output = render({
      ...emptySpec,
      elements: {
        service: {
          links: [
            { url: 'https://docs.example.com', title: 'Documentation' },
            { url: 'https://github.com/example', title: 'Source' },
            { url: 'https://example.com/api' },
          ],
        },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element service {
          link https://docs.example.com 'Documentation'
          link https://github.com/example 'Source'
          link https://example.com/api
        }
      }"
    `)
  })

  it('prints element kind with single tag', () => {
    const output = render({
      ...emptySpec,
      elements: {
        service: {
          tags: ['backend'] as Tag[],
        },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element service {
          #backend
        }
      }"
    `)
  })

  it('prints element with all properties combined', () => {
    const output = render({
      ...emptySpec,
      elements: {
        service: {
          tags: ['internal'] as Tag[],
          title: 'Service',
          summary: { txt: 'A service' },
          description: { txt: 'Full description' },
          technology: 'Node.js',
          notation: 'SVC',
          links: [{ url: 'https://example.com', title: 'Docs' }],
          style: { shape: 'rectangle', color: 'green' },
        },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element service {
          #internal
          title 'Service'
          summary '
            A service
          '
          description '
            Full description
          '
          technology 'Node.js'
          notation 'SVC'
          link https://example.com 'Docs'
          style {
            shape rectangle
            color green
          }
        }
      }"
    `)
  })

  it('prints element with title containing single quotes', () => {
    const output = render({
      ...emptySpec,
      elements: {
        service: {
          title: 'It\'s a service',
        },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element service {
          title 'It\\'s a service'
        }
      }"
    `)
  })

  it('prints multiple elements with different properties', () => {
    const output = render({
      ...emptySpec,
      elements: {
        person: { style: { shape: 'person' } },
        system: { title: 'Core System', technology: 'Java' },
        database: { style: { shape: 'storage', color: 'amber' } },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        element person {
          style {
            shape person
          }
        }
        element system {
          title 'Core System'
          technology 'Java'
        }
        element database {
          style {
            shape storage
            color amber
          }
        }
      }"
    `)
  })

  it('prints deploymentNodes', () => {
    const output = render({
      deployments: {
        zone: {
          style: {
            border: 'dotted',
          },
        },
        vm: {
          tags: ['internal', 'v2'] as Tag[],
          links: [{ url: 'https://example.com', title: 'Docs' }],
        },
      },
    })
    expect(output).toMatchInlineSnapshot(`
      "specification {
        deploymentNode zone {
          style {
            border dotted
          }
        }
        deploymentNode vm {
          #internal, #v2
          link https://example.com 'Docs'
        }
      }"
    `)
  })
})
