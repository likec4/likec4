import type { EdgeId, Fqn, NodeId, StepPath } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { type SharedTab, decodeSharedTab, encodeSharedTab } from './shared-tab'

const customer = 'cloud.customer' as Fqn

const plain: SharedTab = {
  v: 1,
  leftOpen: false,
  section: 'views',
  inspectorAs: 'closed',
  inspector: { type: 'view' },
  dynamic: 'sequence',
  selectedNodes: [],
  selectedEdges: [],
  collapsedFlows: [],
}

/** The text as the share route gets it from a link */
const throughUrl = (text: string) => new URL(`https://likec4.dev/share/?state=${text}`).searchParams.get('state')!

describe('shared tab in a link', () => {
  it('is read as it was written', () => {
    const shared: SharedTab = {
      ...plain,
      leftOpen: true,
      section: 'elements',
      inspectorAs: 'peek',
      inspector: { type: 'element', fqn: customer },
      expanded: { type: 'element', fqn: customer },
      dynamic: 'diagram',
      comparing: 'auto',
      center: { x: -10, y: 20, zoom: 0.5 },
      walkthroughStep: 'step-01.2' as StepPath,
      focused: 'customer' as NodeId,
      selectedNodes: ['customer' as NodeId],
      selectedEdges: ['1abc' as EdgeId],
      collapsedFlows: ['step-01' as StepPath],
      relationships: { subject: customer, scope: 'view' },
      relationshipDetails: { edgeId: '1abc' as EdgeId },
    }
    expect(decodeSharedTab(encodeSharedTab(shared))).toEqual(shared)
  })

  it('leaves out what has its usual value', () => {
    expect(encodeSharedTab(plain)).toBe('(v~1)~')
    expect(decodeSharedTab('(v~1)~')).toEqual(plain)
  })

  it('is readable in a URL', () => {
    const text = encodeSharedTab({
      ...plain,
      inspector: { type: 'element', fqn: customer },
      center: { x: -10, y: 20, zoom: 0.5 },
      selectedNodes: ['customer' as NodeId],
    })
    expect(text).toBe(
      '(v~1~inspector~(type~element~fqn~cloud.customer)selectedNodes~!customer~~center~(x~-10~y~20~zoom~0.5))~',
    )
    expect(new URL(`https://likec4.dev/share/?state=${text}`).href).toContain(text)
  })

  it('keeps any text on its way through a URL', () => {
    const shared: SharedTab = {
      ...plain,
      selectedNodes: ['облако.клиент-ü', '1_a-b.c~d', '(x)*+%20&=#?!\'"<> /', 'true'].map(id => id as NodeId),
    }
    expect(decodeSharedTab(throughUrl(encodeSharedTab(shared)))).toEqual(shared)
  })

  it('is read without its last tilde, which a text editor or a messenger may leave out of the link', () => {
    const shared: SharedTab = { ...plain, relationshipDetails: { edgeId: '1abc' as EdgeId } }
    expect(decodeSharedTab(encodeSharedTab(shared).slice(0, -1))).toEqual(shared)
  })

  it('is not read when it is cut, wherever', () => {
    const text = encodeSharedTab({
      ...plain,
      inspector: { type: 'element', fqn: customer },
      selectedNodes: ['customer' as NodeId],
    })
    for (let length = 0; length < text.length - 1; length++) {
      expect(decodeSharedTab(text.slice(0, length))).toBeNull()
    }
  })

  it.each([
    ['not JSURL2', '%%%'],
    ['of a later version', '(v~2)~'],
    ['with a value it does not know', '(v~1~inspectorAs~sideways)~'],
  ])('is not read when it is %s', (_, text) => {
    expect(decodeSharedTab(text)).toBeNull()
  })
})
