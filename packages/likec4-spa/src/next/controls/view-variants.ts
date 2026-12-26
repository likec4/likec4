import { selectDiagramContext, useDiagramSelector } from '@likec4/diagram'
import { createReactComponent, IconSchema } from '@tabler/icons-react'

/** A sequence diagram: two lifelines, a call and its response */
const IconSequence = createReactComponent('outline', 'likec4-sequence', 'Likec4Sequence', [
  ['path', { d: 'M6 3v18', key: 'svg-0' }],
  ['path', { d: 'M18 3v18', key: 'svg-1' }],
  ['path', { d: 'M6 8h12', key: 'svg-2' }],
  ['path', { d: 'M15 5l3 3l-3 3', key: 'svg-3' }],
  ['path', { d: 'M18 16h-12', key: 'svg-4' }],
  ['path', { d: 'M9 13l-3 3l3 3', key: 'svg-5' }],
])

/** The ways to draw a dynamic view */
export const viewVariants = [
  { value: 'diagram', label: 'Diagram', hint: 'Elements and relationships', icon: IconSchema },
  { value: 'sequence', label: 'Sequence', hint: 'Steps as a sequence diagram', icon: IconSequence },
] as const

const selectVariant = selectDiagramContext(
  s => s.dynamicViewVariant,
)

/**
 * How the diagram draws the dynamic view now
 */
export function useViewVariant() {
  return useDiagramSelector(selectVariant)
}
