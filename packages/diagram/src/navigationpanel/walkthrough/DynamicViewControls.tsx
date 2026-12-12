import { css } from '@likec4/styles/css'
import { Button } from '@mantine/core'
import { IconPlayerPlayFilled } from '@tabler/icons-react'
import { useIsComparingLayouts } from '../../context/ComparingLayoutsContext'
import { useDiagram } from '../../hooks/useDiagram'
import { Tooltip } from '../_common'
import { useNavigationActor } from '../hooks'

export function StartWalkthroughButton() {
  const isComparing = useIsComparingLayouts()
  const diagram = useDiagram()
  const actor = useNavigationActor()

  let tooltipLabel = 'Start Dynamic View Walkthrough'
  switch (true) {
    // case !enableReadOnly:
    //   tooltipLabel = 'Walkthrough not available in Edit mode'
    //   break
    case isComparing:
      tooltipLabel = 'Walkthrough not available when Compare is active'
      break
  }

  return (
    <Tooltip label={tooltipLabel}>
      <Button
        variant="filled"
        fw="500"
        onClick={e => {
          e.stopPropagation()
          actor.closeDropdown()
          diagram.startWalkthrough()
        }}
        size="compact-xs"
        h={26}
        disabled={isComparing}
        classNames={{
          root: css({
            flexShrink: 0,
          }),
          label: css({
            display: {
              base: 'none',
              '@/md': 'inherit',
            },
          }),
          section: css({
            marginInlineStart: {
              base: '0',
              '@/md': '2',
            },
          }),
        }}
        rightSection={<IconPlayerPlayFilled size={10} />}
      >
        Start
      </Button>
    </Tooltip>
  )
}
