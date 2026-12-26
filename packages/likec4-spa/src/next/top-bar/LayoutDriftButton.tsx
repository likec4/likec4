import { useDiagramCompareLayout } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { token } from '@likec4/styles/tokens'
import { Button, HoverCard, HoverCardDropdown, HoverCardTarget, Notification } from '@mantine/core'
import { IconAlertTriangle } from '@tabler/icons-react'
import { driftText } from '../changes/drift-text'
import { selectTabSnapshot, useTabSelector } from '../state/ctx'
import { selectIsWalkthrough } from '../state/tab.selectors'
import { IconButton } from '../ui/buttons'

const selectWalkthrough = selectTabSnapshot(selectIsWalkthrough)

/**
 * The view of the tab was laid out by hand, and the model changed since: a warning in the top bar that starts
 * the comparison with the latest auto layout, with what changed in a card on hover.
 * Nothing while it compares (`CompareBar` has the controls), or while a walkthrough runs.
 * A copy of the layout warning of the diagram's navigation panel.
 */
export function LayoutDriftButton() {
  const [compare, { toggleCompare }] = useDiagramCompareLayout()
  const isWalkthrough = useTabSelector(selectWalkthrough)
  if (!compare.isEnabled || compare.state === 'comparing' || isWalkthrough) {
    return null
  }
  return (
    <HoverCard width={320} position="bottom-end" openDelay={600} closeDelay={200} offset={4}>
      <HoverCardTarget>
        <IconButton
          type="button"
          layerStyle="surface.warning"
          css={{
            // narrow: no room for it beside the tab, the inspector of the view has the warning
            smDown: { display: 'none' },
            // the light tint is lost on the light canvas: a step stronger there
            _light: {
              color: { _hover: 'status.warning.filled.text' },
              backgroundColor: { base: 'status.warning.light.hover', _hover: 'status.warning.filled' },
            },
          }}
          // the card is for the pointer only: the name says what it shows
          aria-label={`${driftText.compare}. ${driftText.title}: ${driftText.describe(compare.drifts)}`}
          onClick={() => toggleCompare('on')}
        >
          <IconAlertTriangle size={16} stroke={2} />
        </IconButton>
      </HoverCardTarget>
      <HoverCardDropdown p={0}>
        <Notification
          color={token.var('colors.status.warning.filled')}
          withBorder={false}
          withCloseButton={false}
          title={driftText.title}
        >
          <styled.p margin="0" marginTop="0.5" textStyle="caption" color="text.default">
            {driftText.describe(compare.drifts)}
          </styled.p>
          <Button mt="xs" size="compact-sm" variant="default" onClick={() => toggleCompare('on')}>
            {driftText.compare}
          </Button>
        </Notification>
      </HoverCardDropdown>
    </HoverCard>
  )
}
