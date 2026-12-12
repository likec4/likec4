import type { DynamicViewDisplayVariant } from '@likec4/core'
import { css } from '@likec4/styles/css'
import { type SegmentedControlItem, SegmentedControl } from '@mantine/core'
import { selectDiagramContext, useDiagram, useDiagramSelector } from '../../hooks'

const dynamicViewModes = [
  {
    value: 'diagram',
    label: 'Diagram',
  },
  {
    value: 'sequence',
    label: 'Sequence',
  },
] satisfies SegmentedControlItem<DynamicViewDisplayVariant>[]

const selectDynamicViewVariant = selectDiagramContext(c => c.dynamicViewVariant)

export function DynamicViewModeSwitcher() {
  const value = useDiagramSelector(selectDynamicViewVariant)
  const diagram = useDiagram()

  return (
    <SegmentedControl<DynamicViewDisplayVariant>
      value={value}
      data={dynamicViewModes}
      onChange={variant => {
        diagram.switchDynamicViewVariant(variant)
      }}
      size="xs"
      classNames={{
        label: css({
          fontSize: 'xxs',
        }),
      }}
    />
  )
}
