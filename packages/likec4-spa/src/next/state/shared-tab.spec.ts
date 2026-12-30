import type { DocId, EdgeId, Fqn, NodeId, ProjectId, StepPath, ViewId } from '@likec4/core/types'
import { describe, expect, it } from 'vitest'
import { type SharedTab, SharedTabCodec } from './shared-tab'

const customer = 'cloud.customer' as Fqn

const shared: SharedTab = {
  id: 'main',
  projectId: 'cloud-system' as ProjectId,
  viewId: 'index' as ViewId,
  title: 'Landscape',
  viewType: 'element',
  leftOpen: true,
  inspector: { type: 'element', fqn: customer },
  expandedElement: { type: 'element', fqn: customer, title: 'Customer' },
  doc: { id: 'docs/adr/0001 (draft).md' as DocId, title: 'Решение ~1' },
  relationships: { subject: customer, scope: 'view' },
  relationshipDetails: { edgeId: '1abc' as EdgeId },
  inspectorStartsAs: 'peek',
  diagram: {
    viewport: { x: -10.25, y: 20, zoom: 0.5 },
    viewportChangedManually: true,
    dynamicViewVariant: 'diagram',
    walkthroughStepId: 'step-01.2' as StepPath,
    focusedNode: null,
    collapsedFlows: ['step-01' as StepPath],
    selected: { nodes: ['облако.клиент-ü', '1_a-b.c~d', '(x)*+%20&=#?!\'"<> /', 'true'] as NodeId[], edges: [] },
  },
  version: 1,
}

describe('SharedTabCodec', () => {
  it('reads what it wrote, after its way through a URL', () => {
    const url = new URL(`https://likec4.dev/share/?state=${SharedTabCodec.encode(shared)}`)
    expect(SharedTabCodec.decode(url.searchParams.get('state')!)).toEqual(shared)
  })

  it('does not read a text that is cut, wherever', () => {
    const text = SharedTabCodec.encode(shared)
    // without the last bracket and tilde it still has it all
    for (let length = 0; length < text.length - 2; length++) {
      expect(() => SharedTabCodec.decode(text.slice(0, length))).toThrow()
    }
  })

  it('does not read a tab that does not fit', () => {
    const text = SharedTabCodec.encode(shared)
    expect(() => SharedTabCodec.decode(text.replace('version~1', 'version~2'))).toThrow('version')
    expect(() => SharedTabCodec.decode(text.replace('peek', 'sideways'))).toThrow('inspectorStartsAs')
  })
})
