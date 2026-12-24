import type { LikeC4ViewModel } from '@likec4/core/model'
import type { aux, ProcessedView } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { mockModelStyles, withEdgeStyles } from '../__mocks__/view-model'
import { generateMermaid } from '../mmd/generate-mmd'
import { generatePuml } from '../puml/generate-puml'

function node(id: string, props: object = {}) {
  return { id, title: id, parent: null, children: [], shape: 'rectangle', color: 'primary', ...props }
}

function step(id: string, source: string, target: string, props: object = {}) {
  return { id, source, target, label: `${source} to ${target}`, parent: null, ...props }
}

function sequenceView(props: object): LikeC4ViewModel<aux.Unknown> {
  const $view = withEdgeStyles(
    {
      _type: 'dynamic',
      id: 'checkout',
      title: 'Checkout',
      variant: 'sequence',
      autoLayout: { direction: 'LR' },
      ...props,
    } as unknown as ProcessedView,
  )
  return {
    titleOrId: $view.title,
    $view,
    $model: { ...mockModelStyles, specification: { relationships: { async: { line: 'dashed' } } } },
  } as unknown as LikeC4ViewModel<aux.Unknown>
}

const nodes = [
  node('customer', { title: 'Customer', shape: 'person' }),
  node('shop', { title: 'Shop', children: ['shop.web', 'shop.api', 'shop.db', 'shop.jobs'] }),
  node('shop.web', { title: 'Web App', technology: 'React', parent: 'shop', shape: 'browser' }),
  node('shop.api', { title: 'API', parent: 'shop' }),
  node('shop.db', { title: 'Orders', parent: 'shop', shape: 'cylinder' }),
  node('shop.jobs', { title: 'Jobs', parent: 'shop', shape: 'queue' }),
]

describe('sequence export', () => {
  describe('steps', () => {
    const view = sequenceView({
      nodes,
      edges: [
        step('step-01', 'customer', 'shop.web', { label: 'pays', technology: 'HTTPS' }),
        step('step-02', 'shop.web', 'shop.api', { label: null, technology: 'REST' }),
        step('step-03', 'shop.api', 'shop.api', { label: null }),
        step('step-04', 'shop.api', 'shop.web', { label: 'returns the order' }),
        step('step-05', 'shop.api', 'shop.jobs', { label: 'sends the email later', line: 'dotted' }),
        step('step-06', 'shop.web', 'customer', { label: 'asks for feedback', line: 'solid' }),
        step('step-07', 'shop.api', 'shop.jobs', { label: 'cleans up', kind: 'async' }),
      ],
      flow: ['step-01', 'step-02', 'step-03', 'step-04', 'step-05', 'step-06', 'step-07'],
    })

    it('Mermaid', () => {
      expect(generateMermaid(view)).toMatchInlineSnapshot(`
        "---
        title: "Checkout"
        ---
        sequenceDiagram
          actor Customer as Customer
          participant ShopWeb as Web App
          participant ShopApi as API
          participant ShopJobs as Jobs
          Customer->>ShopWeb: pays
          ShopWeb->>ShopApi: REST
          ShopApi->>ShopApi: #32;
          ShopApi-->>ShopWeb: returns the order
          ShopApi-->>ShopJobs: sends the email later
          ShopWeb->>Customer: asks for feedback
          ShopApi-->>ShopJobs: cleans up
        "
      `)
    })

    it('PlantUML', () => {
      expect(generatePuml(view)).toMatchInlineSnapshot(`
        "@startuml
        title "Checkout"
        hide footbox

        actor "Customer" as Customer
        participant "Web App\\n<size:10>[React]</size>" as ShopWeb
        participant "API" as ShopApi
        queue "Jobs" as ShopJobs
        Customer -> ShopWeb : pays\\n<size:8>[HTTPS]</size>
        ShopWeb -> ShopApi : REST
        ShopApi -> ShopApi
        ShopApi --> ShopWeb : returns the order
        ShopApi --> ShopJobs : sends the email later
        ShopWeb -> Customer : asks for feedback
        ShopApi --> ShopJobs : cleans up
        @enduml
        "
      `)
    })
  })

  describe('flow control', () => {
    const view = sequenceView({
      nodes,
      edges: [
        step('s1', 'customer', 'shop.web'),
        step('s2', 'shop.web', 'shop.api'),
        step('s3', 'shop.web', 'shop.db'),
        step('s4', 'shop.api', 'shop.db'),
        step('s5', 'shop.db', 'shop.jobs'),
        step('s6', 'shop.api', 'shop.jobs'),
        step('s7', 'shop.web', 'shop.jobs'),
        step('s8', 'shop.api', 'shop.web'),
        step('s9', 'shop.api', 'shop.api'),
        step('s10', 'shop.web', 'customer'),
      ],
      flow: [
        {
          _type: 'alt',
          id: 'alt',
          title: 'payment',
          flow: [
            { _type: 'alt-when', id: 'when', title: 'card', flow: ['s1'] },
            {
              _type: 'alt-if',
              id: 'if',
              title: 'voucher',
              flow: [{ _type: 'loop', id: 'loop', title: 'until valid', flow: ['s2'] }],
            },
            { _type: 'alt-else', id: 'else', flow: ['s3'] },
          ],
        },
        {
          _type: 'try',
          id: 'try',
          title: 'save the order',
          flow: [
            {
              _type: 'try-block',
              id: 'try-block',
              flow: [
                { _type: 'par', id: 'par', flow: ['s4', 's5', 's6', { _type: 'opt', id: 'opt', flow: ['s7'] }] },
              ],
            },
            {
              _type: 'try-catch',
              id: 'catch',
              title: 'no stock',
              flow: [{ _type: 'break', id: 'break', flow: ['s8'] }],
            },
            { _type: 'try-finally', id: 'finally', flow: ['s9'] },
          ],
        },
        's10',
      ],
    })

    it('Mermaid', () => {
      expect(generateMermaid(view)).toMatchInlineSnapshot(`
        "---
        title: "Checkout"
        ---
        sequenceDiagram
          actor Customer as Customer
          participant ShopWeb as Web App
          participant ShopApi as API
          participant ShopDb as Orders
          participant ShopJobs as Jobs
          alt payment: card
            Customer->>ShopWeb: customer to shop.web
          else voucher
            loop until valid
              ShopWeb->>ShopApi: shop.web to shop.api
            end
          else
            ShopWeb->>ShopDb: shop.web to shop.db
          end
          critical try: save the order
            par
              ShopApi->>ShopDb: shop.api to shop.db
              ShopDb->>ShopJobs: shop.db to shop.jobs
            and
              ShopApi->>ShopJobs: shop.api to shop.jobs
            and
              opt
                ShopWeb->>ShopJobs: shop.web to shop.jobs
              end
            end
          option catch: no stock
            break
              ShopApi-->>ShopWeb: shop.api to shop.web
            end
          option finally
            ShopApi->>ShopApi: shop.api to shop.api
          end
          ShopWeb-->>Customer: shop.web to customer
        "
      `)
    })

    it('PlantUML', () => {
      expect(generatePuml(view)).toMatchInlineSnapshot(`
        "@startuml
        title "Checkout"
        hide footbox

        actor "Customer" as Customer
        participant "Web App\\n<size:10>[React]</size>" as ShopWeb
        participant "API" as ShopApi
        database "Orders" as ShopDb
        queue "Jobs" as ShopJobs
        alt payment: card
          Customer -> ShopWeb : customer to shop.web
        else voucher
          loop until valid
            ShopWeb -> ShopApi : shop.web to shop.api
          end
        else
          ShopWeb -> ShopDb : shop.web to shop.db
        end
        group try [save the order]
          par
            ShopApi -> ShopDb : shop.api to shop.db
            ShopDb -> ShopJobs : shop.db to shop.jobs
          else
            ShopApi -> ShopJobs : shop.api to shop.jobs
          else
            opt
              ShopWeb -> ShopJobs : shop.web to shop.jobs
            end
          end
        else catch no stock
          break
            ShopApi --> ShopWeb : shop.api to shop.web
          end
        else finally
          ShopApi -> ShopApi : shop.api to shop.api
        end
        ShopWeb --> Customer : shop.web to customer
        @enduml
        "
      `)
    })
  })

  describe('special characters', () => {
    const view = sequenceView({
      nodes: [
        node('end', { title: 'The "end"; #1' }),
        node('db-a', { title: 'Main\ndatabase' }),
        node('db_a', { title: 'Replica' }),
        node('db.a', { title: 'Backup' }),
      ],
      edges: [
        step('s1', 'end', 'db-a', { label: 'saves; <b>all</b>\nitems #2' }),
        step('s2', 'db-a', 'db_a'),
        step('s3', 'db-a', 'db.a'),
      ],
      flow: ['s1', { _type: 'opt', id: 'opt', title: 'on\nweekends; #3', flow: ['s2', 's3'] }],
    })

    it('Mermaid', () => {
      expect(generateMermaid(view)).toMatchInlineSnapshot(`
        "---
        title: "Checkout"
        ---
        sequenceDiagram
          participant End_ as The "end"#59; #35;1
          participant Db_a as Main<br/>database
          participant Db_a2 as Replica
          participant DbA as Backup
          End_->>Db_a: saves#59; #60;b#62;all#60;/b#62;<br/>items #35;2
          opt on<br/>weekends#59; #35;3
            Db_a->>Db_a2: db-a to db_a
            Db_a->>DbA: db-a to db.a
          end
        "
      `)
    })

    it('PlantUML', () => {
      expect(generatePuml(view)).toMatchInlineSnapshot(`
        "@startuml
        title "Checkout"
        hide footbox

        participant "The 'end'; #1" as End
        participant "Main\\ndatabase" as DbA
        participant "Replica" as Db_a
        participant "Backup" as DbA2
        End -> DbA : saves; <b>all</b>\\nitems #2
        opt on weekends; #3
          DbA -> Db_a : db-a to db_a
          DbA -> DbA2 : db-a to db.a
        end
        @enduml
        "
      `)
    })
  })

  it('ends a Mermaid message without a label with a space that is not trimmed', () => {
    const view = sequenceView({
      nodes,
      edges: [step('step-01', 'shop.web', 'shop.api', { label: null })],
      flow: ['step-01'],
    })

    expect(generateMermaid(view).trimEnd()).toMatch(/ShopWeb->>ShopApi: #32;$/)
  })

  it('renames elements that are commands or keywords', () => {
    const view = sequenceView({
      nodes: [node('title'), node('details')],
      edges: [step('s1', 'title', 'details')],
      flow: ['s1'],
    })
    expect(generatePuml(view)).toContain('Title_ -> Details : title to details')
    expect(generateMermaid(view)).toContain('Title_->>Details_: title to details')
  })

  it.for(['#1 attempt', '--retry'])('escapes the PlantUML block title %s', title => {
    const view = sequenceView({
      nodes,
      edges: [step('s1', 'customer', 'shop.web')],
      flow: [{ _type: 'loop', id: 'loop', title, flow: ['s1'] }],
    })
    expect(generatePuml(view)).toContain(`loop ~${title}\n`)
  })

  it.for([
    { reason: 'the diagram variant', props: { variant: 'diagram' } },
    { reason: 'a view without steps', props: { edges: [], flow: [] } },
  ])('keeps the graph for $reason', ({ props }) => {
    const view = sequenceView({ nodes, edges: [step('s1', 'customer', 'shop.web')], flow: ['s1'], ...props })
    expect(generateMermaid(view)).toContain('graph LR')
    expect(generatePuml(view)).toContain('left to right direction')
  })
})
