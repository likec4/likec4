import type { DynamicViewDisplayVariant } from '@likec4/core/types'
import type { HTMLMotionProps } from 'motion/react'
import { css, cx } from '@likec4/styles/css'
import { type ButtonProps, Button } from '@mantine/core'
import {
  IconPlayerPlayFilled,
} from '@tabler/icons-react'
import * as m from 'motion/react-m'
import { forwardRef } from 'react'
import { useIsComparingLayouts } from '../../context/ComparingLayoutsContext'
import { useEnabledFeatures } from '../../context/DiagramFeatures'
import { useDiagram } from '../../hooks/useDiagram'
import { Tooltip } from '../_common'
import { useNavigationActor } from '../hooks'
import { DynamicViewModeSwitcher } from './DynamicViewModeSwitcher'

export const TriggerWalkthroughButton = forwardRef<HTMLButtonElement, ButtonProps & HTMLMotionProps<'button'>>((
  props,
  ref,
) => (
  <Button
    variant="filled"
    size="xs"
    fw="500"
    {...props}
    ref={ref}
    component={m.button}
    whileTap={{
      scale: 0.95,
    }}
    layout="position"
    layoutId={'trigger-dynamic-walkthrough'}
    className={cx(
      props.className,
      css({
        flexShrink: 0,
      }),
    )}
  />
))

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
      <TriggerWalkthroughButton
        onClick={e => {
          e.stopPropagation()
          actor.closeDropdown()
          diagram.startWalkthrough()
        }}
        initial={{ opacity: 0, scale: 0.9, translateX: -10 }}
        animate={{ opacity: 1, scale: 1, translateX: 0 }}
        exit={{ opacity: 0, translateX: -20 }}
        size="compact-xs"
        h={26}
        disabled={isComparing}
        classNames={{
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
      </TriggerWalkthroughButton>
    </Tooltip>
  )
}

export function DynamicViewControls() {
  return (
    <>
      <DynamicViewModeSwitcher />
      <StartWalkthroughButton />
    </>
  )
}
