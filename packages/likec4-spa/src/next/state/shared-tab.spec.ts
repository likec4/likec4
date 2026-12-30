import type { EdgeId, Fqn, NodeId, StepPath } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { type SharedTab, decodeSharedTab, encodeSharedTab } from './shared-tab'

const customer = 'cloud.customer' as Fqn

const plain: SharedTab = {
  leftOpen: false,
  inspector: { type: 'view' },
  relationships: null,
  relationshipDetails: null,
  expandedElement: null,
  link: { section: 'views', inspector: 'closed' },
  diagram: {
    viewport: { x: 0, y: 0, zoom: 1 },
    viewportChangedManually: false,
    dynamicViewVariant: 'sequence',
    walkthroughStepId: null,
    focusedNode: null,
    collapsedFlows: [],
  },
}

const selected = (...nodes: string[]): SharedTab => ({
  ...plain,
  diagram: { ...plain.diagram, replay: [{ type: 'xyflow.select', nodes: nodes.map(id => id as NodeId), edges: [] }] },
})

/** The text as the share route gets it from a link */
const throughUrl = (text: string) => new URL(`https://likec4.dev/share/?state=${text}`).searchParams.get('state')!

describe('shared tab in a link', () => {
  it('is read as it was written', () => {
    const shared: SharedTab = {
      leftOpen: true,
      inspector: { type: 'element', fqn: customer },
      expandedElement: { type: 'element', fqn: customer, title: 'Customer' },
      relationships: { subject: customer, scope: 'view' },
      relationshipDetails: { edgeId: '1abc' as EdgeId },
      link: { section: 'elements', inspector: 'peek', comparing: 'auto' },
      diagram: {
        viewport: { x: 0, y: 0, zoom: 1 },
        viewportChangedManually: true,
        center: { x: -10, y: 20, zoom: 0.5 },
        dynamicViewVariant: 'diagram',
        walkthroughStepId: 'step-01.2' as StepPath,
        focusedNode: 'customer' as NodeId,
        collapsedFlows: ['step-01' as StepPath],
        replay: [
          { type: 'compare.start' },
          { type: 'xyflow.select', nodes: ['customer' as NodeId], edges: ['1abc' as EdgeId] },
        ],
      },
    }
    expect(decodeSharedTab(encodeSharedTab(shared))).toEqual({ tab: shared })
  })

  it('has its version, and leaves out what is as usual', () => {
    expect(encodeSharedTab(plain)).toBe('(v~1)~')
    expect(decodeSharedTab('(v~1)~')).toEqual({ tab: plain })
  })

  it('is readable in a URL', () => {
    const { diagram } = selected('customer')
    const text = encodeSharedTab({
      ...plain,
      inspector: { type: 'element', fqn: customer },
      link: { section: 'elements', inspector: 'closed' },
      diagram: { ...diagram, viewportChangedManually: true, center: { x: -10, y: 20, zoom: 0.5 } },
    })
    expect(text).toBe(
      '(v~1~inspector~(type~element~fqn~cloud.customer)diagram~(viewportChangedManually~~replay~!(type~xyflow.select~nodes~!customer~~edges~!)~center~(x~-10~y~20~zoom~0.5))link~(section~elements))~',
    )
    expect(new URL(`https://likec4.dev/share/?state=${text}`).href).toContain(text)
  })

  it('keeps any text on its way through a URL', () => {
    const shared = selected('облако.клиент-ü', '1_a-b.c~d', '(x)*+%20&=#?!\'"<> /', 'true')
    expect(decodeSharedTab(throughUrl(encodeSharedTab(shared)))).toEqual({ tab: shared })
  })

  it('is read without its last tilde, which a text editor or a messenger may leave out of the link', () => {
    const shared: SharedTab = { ...plain, relationshipDetails: { edgeId: '1abc' as EdgeId } }
    expect(decodeSharedTab(encodeSharedTab(shared).slice(0, -1))).toEqual({ tab: shared })
  })

  it('is not read when it is cut, wherever', () => {
    const text = encodeSharedTab({ ...selected('customer'), inspector: { type: 'element', fqn: customer } })
    for (let length = 0; length < text.length - 1; length++) {
      expect(decodeSharedTab(text.slice(0, length))).toEqual({ problem: 'damaged' })
    }
  })

  it.each([
    ['not JSURL2', '%%%'],
    ['without a version', '(leftOpen~~)~'],
    ['with a value it does not know', '(v~1~link~(inspector~sideways))~'],
    ['with an event a tab must not send', '(v~1~diagram~(replay~!(type~layout.align)))~'],
    ['empty', ''],
  ])('is not read when it is %s', (_, text) => {
    expect(decodeSharedTab(text)).toEqual({ problem: 'damaged' })
  })

  it('of another version is read if it fits', () => {
    expect(decodeSharedTab('(v~2~leftOpen~~new~1)~')).toEqual({ tab: { ...plain, leftOpen: true } })
    expect(decodeSharedTab('(v~2~leftOpen~wide)~')).toEqual({ problem: 'otherVersion' })
  })
})
