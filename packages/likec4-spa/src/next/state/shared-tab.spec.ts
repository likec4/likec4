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

const encodeJson = (value: unknown) => btoa(JSON.stringify(value))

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
    expect(encodeSharedTab(plain)).toBe(encodeJson({ v: 1 }).replaceAll('=', ''))
    expect(decodeSharedTab(encodeSharedTab(plain))).toEqual(plain)
  })

  it('keeps any text, and only characters safe in a URL', () => {
    const shared: SharedTab = { ...plain, selectedNodes: ['облако.клиент-ü>>>???' as NodeId] }
    const text = encodeSharedTab(shared)
    expect(text).toMatch(/^[\w-]+$/)
    expect(decodeSharedTab(text)).toEqual(shared)
  })

  it.each([
    ['cut', encodeSharedTab({ ...plain, leftOpen: true }).slice(0, -5)],
    ['not base64', '%%%'],
    ['of a later version', encodeJson({ v: 2 })],
    ['with a value it does not know', encodeJson({ v: 1, inspectorAs: 'sideways' })],
  ])('is not read when it is %s', (_, text) => {
    expect(decodeSharedTab(text)).toBeNull()
  })
})
