import { type LayoutType, invariant } from '@likec4/core'
import { css } from '@likec4/styles/css'
import { token } from '@likec4/styles/tokens'
import { type SegmentedControlItem, SegmentedControl } from '@mantine/core'

const data = [
  { value: 'manual', label: 'Saved manual' },
  { value: 'auto', label: 'Latest auto' },
] satisfies SegmentedControlItem[]

export function LayoutTypeSwitcher({
  value,
  onChange,
}: {
  value: LayoutType
  onChange: (layout: LayoutType) => void
}) {
  return (
    <SegmentedControl
      size="xs"
      color={value === 'manual' ? token.var('colors.likec4.compare.manual') : token.var('colors.likec4.compare.latest')}
      value={value}
      onChange={layout => {
        invariant(layout === 'manual' || layout === 'auto', 'Invalid layout type')
        onChange(layout)
      }}
      classNames={{
        label: css({
          fontSize: 'xs',
          '&:is([data-active])': {
            fontWeight: 'medium',
            color: value === 'manual' ? 'status.warning.filled.text' : 'status.success.filled.text',
          },
        }),
      }}
      data={data} />
  )
}
