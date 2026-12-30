import { useDiagramCompareLayout } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { token } from '@likec4/styles/tokens'
import { SegmentedControl } from '@mantine/core'

const layouts = [
  { value: 'manual', label: 'Manual' },
  { value: 'auto', label: 'Latest' },
] as const

const isLayout = (value: string): value is 'manual' | 'auto' => value === 'manual' || value === 'auto'

// the layout shown in its compare color, the text on it as on the matching status fill
const labelClass = {
  manual: css({ '&:is([data-active])': { fontWeight: 'medium', color: 'status.warning.filled.text' } }),
  auto: css({ '&:is([data-active])': { fontWeight: 'medium', color: 'status.success.filled.text' } }),
} as const

/**
 * Which layout the diagram shows while it compares them: the saved manual one or the latest auto layout.
 * Over the drifts in the left dock; in the top bar while the dock is closed.
 */
export function LayoutSwitch({ fullWidth = false }: { fullWidth?: boolean }) {
  const [{ isEnabled, layout }, ops] = useDiagramCompareLayout()
  if (!isEnabled) {
    return null
  }
  return (
    <SegmentedControl
      size="xs"
      fullWidth={fullWidth}
      // the head of the dock is a flex row
      {...fullWidth && { flex: 1 }}
      withItemsBorders={false}
      aria-label="Layout shown"
      color={token.var(layout === 'manual' ? 'colors.likec4.compare.manual' : 'colors.likec4.compare.latest')}
      classNames={{ label: labelClass[layout] }}
      value={layout}
      onChange={value => {
        if (isLayout(value)) {
          ops.switchLayout(value)
        }
      }}
      data={layouts}
    />
  )
}
