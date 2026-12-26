import type { AutoLayoutDirection } from '@likec4/core'
import type { EdgeRouting, ViewChange } from '@likec4/core/types'
import type { MouseEvent as ReactMouseEvent } from 'react'
import {
  Box,
  Flex,
  FloatingIndicator,
  Popover,
  PopoverDropdown,
  PopoverTarget,
  Text,
  UnstyledButton,
} from '@mantine/core'
import {
  type UseMovePosition,
  clampUseMovePosition,
  useHover,
  useMergedRef,
  useMove,
  useUncontrolled,
} from '@mantine/hooks'
import { useDebouncedCallback } from '@react-hookz/web'
import { IconLayoutDashboard } from '@tabler/icons-react'
import { deepEqual } from 'fast-equals'
import { forwardRef, useMemo, useState } from 'react'
import { nextAutoLayout } from '../../editor/actor/actions'
import { useCurrentViewRouting } from '../../hooks/useCurrentView'
import { selectDiagramContext, useDiagram, useDiagramSelector } from '../../hooks/useDiagram'
import { useEditorActorRef } from '../../hooks/useEditorActor'
import { useMantinePortalProps } from '../../hooks/useMantinePortalProps'
import { PanelActionIcon } from '../_common'
import { Tooltip } from './_common'
import * as css from './styles'

const selector = selectDiagramContext(
  (state) => ({
    viewId: state.view.id,
    isManualLayout: state.view._layout === 'manual',
    autoLayout: state.view.autoLayout,
  }),
  deepEqual,
)

export const ChangeAutoLayoutButton = () => {
  const diagram = useDiagram()
  const editorActor = useEditorActorRef()
  const [rootRef, setRootRef] = useState<HTMLDivElement | null>(null)
  const [controlsRefs, setControlsRefs] = useState<Record<AutoLayoutDirection, HTMLButtonElement | null>>({} as any)
  const [routingRefs, setRoutingRefs] = useState<Record<EdgeRouting, HTMLButtonElement | null>>({
    spline: null,
    ortho: null,
  })
  const {
    autoLayout,
    viewId,
    isManualLayout,
  } = useDiagramSelector(selector)
  const portalProps = useMantinePortalProps()
  const routing = useCurrentViewRouting()

  const { ref, hovered: isSpacingHovered } = useHover()

  const setControlRef = (name: AutoLayoutDirection) => (node: HTMLButtonElement) => {
    controlsRefs[name] = node
    setControlsRefs(controlsRefs)
  }

  // Stable per value, so React attaches each ref once instead of on every render
  const routingRef = useMemo(() => {
    const callback = (name: EdgeRouting) => (node: HTMLButtonElement | null) => {
      setRoutingRefs(refs => refs[name] === node ? refs : { ...refs, [name]: node })
    }
    return { spline: callback('spline'), ortho: callback('ortho') }
  }, [])

  const changeAutoLayout = (change: Partial<ViewChange.ChangeAutoLayout['layout']>) => {
    // Read at the time of the call, spacing changes are debounced
    const viewLayout = diagram.getContext().view.autoLayout
    const queuedLayout = editorActor?.getSnapshot().context.queuedAutoLayout
    diagram.triggerChange(nextAutoLayout(viewLayout, queuedLayout, change))
  }

  const setAutoLayout = (direction: AutoLayoutDirection) => (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    diagram.fitDiagram()
    changeAutoLayout({ direction })
  }

  const setSpacing = (nodeSep: number | null, rankSep: number | null) => {
    // Force fitDiagram
    diagram.fitDiagram()
    changeAutoLayout({ nodeSep, rankSep })
  }

  const setRouting = (value: EdgeRouting) => (event: ReactMouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    diagram.triggerChange({ op: 'change-routing', routing: value })
  }

  return (
    <Popover
      position="right-start"
      clickOutsideEvents={[
        'pointerdown',
      ]}
      offset={{
        mainAxis: 12,
      }}
      {...portalProps}>
      <PopoverTarget>
        <Tooltip label="Layout options">
          <Box>
            <PanelActionIcon>
              <IconLayoutDashboard />
            </PanelActionIcon>
          </Box>
        </Tooltip>
      </PopoverTarget>
      <PopoverDropdown className="likec4-top-left-panel" p={8} pt={6} opacity={isSpacingHovered ? 0.6 : 1}>
        <Box pos={'relative'} ref={setRootRef}>
          {!isManualLayout && (
            <>
              <FloatingIndicator
                target={controlsRefs[autoLayout.direction]}
                parent={rootRef}
                className={css.autolayoutIndicator}
              />
              <Box mb={10}>
                <Text inline fz={'xs'} c={'dimmed'} fw={500}>Auto layout:</Text>
              </Box>
              <Flex gap={2} wrap={'wrap'} justify={'stretch'} maw={160}>
                <UnstyledButton
                  className={css.autolayoutButton}
                  ref={setControlRef('TB')}
                  onClick={setAutoLayout('TB')}>
                  Top-Bottom
                </UnstyledButton>
                <UnstyledButton
                  className={css.autolayoutButton}
                  ref={setControlRef('BT')}
                  onClick={setAutoLayout('BT')}>
                  Bottom-Top
                </UnstyledButton>
                <UnstyledButton
                  className={css.autolayoutButton}
                  ref={setControlRef('LR')}
                  onClick={setAutoLayout('LR')}>
                  Left-Right
                </UnstyledButton>
                <UnstyledButton
                  className={css.autolayoutButton}
                  ref={setControlRef('RL')}
                  onClick={setAutoLayout('RL')}>
                  Right-Left
                </UnstyledButton>
              </Flex>
              <Box my={10}>
                <Text inline fz={'xs'} c={'dimmed'} fw={500}>Spacing:</Text>
              </Box>
              <SpacingSliders
                ref={ref}
                isVertical={autoLayout.direction === 'TB' || autoLayout.direction === 'BT'}
                key={viewId}
                nodeSep={autoLayout.nodeSep}
                rankSep={autoLayout.rankSep}
                onChange={setSpacing}
              />
            </>
          )}
          <FloatingIndicator
            target={routingRefs[routing]}
            parent={rootRef}
            className={css.autolayoutIndicator}
          />
          <Box mt={isManualLayout ? 0 : 10} mb={10}>
            <Text inline fz={'xs'} c={'dimmed'} fw={500}>Routing:</Text>
          </Box>
          <Flex gap={2} wrap={'wrap'} justify={'stretch'} maw={160}>
            <UnstyledButton
              className={css.autolayoutButton}
              ref={routingRef.spline}
              onClick={setRouting('spline')}>
              Spline
            </UnstyledButton>
            <UnstyledButton className={css.autolayoutButton} ref={routingRef.ortho} onClick={setRouting('ortho')}>
              Ortho
            </UnstyledButton>
          </Flex>
        </Box>
      </PopoverDropdown>
    </Popover>
  )
}

const MAX_SPACING = 400
const SpacingSliders = forwardRef<HTMLDivElement | null, {
  isVertical: boolean
  nodeSep: number | undefined
  rankSep: number | undefined
  onChange: (nodeSep: number, rankSep: number) => void
}>(({
  isVertical,
  nodeSep,
  rankSep,
  onChange,
}, _ref) => {
  if (!isVertical) {
    ;[nodeSep, rankSep] = [rankSep, nodeSep]
  }

  const propagateChange = useDebouncedCallback(
    ({ x, y }: UseMovePosition) => {
      if (!isVertical) {
        ;[x, y] = [y, x]
      }
      onChange(Math.round(x * MAX_SPACING), Math.round(y * MAX_SPACING))
    },
    [onChange, isVertical],
    250,
    2000,
  )

  const [value, setValue] = useUncontrolled({
    defaultValue: clampUseMovePosition({
      x: (nodeSep ?? 100) / MAX_SPACING,
      y: (rankSep ?? 120) / MAX_SPACING,
    }),
    onChange: propagateChange,
  })

  const { ref } = useMove(setValue)

  let nodeSepValue = Math.round(value.x * MAX_SPACING)
  let rankSepValue = Math.round(value.y * MAX_SPACING)
  if (!isVertical) {
    ;[nodeSepValue, rankSepValue] = [rankSepValue, nodeSepValue]
  }

  const mergedRef = useMergedRef(ref, _ref)

  return (
    <Box ref={mergedRef} className={css.spacingSliderBody} pt={'100%'}>
      <Box
        className={css.spacingSliderThumb}
        style={{
          left: `${value.x * 100}%`,
          top: `${value.y * 100}%`,
        }}
      />
      <Box pos={'absolute'} left={2} bottom={2}>
        <Text component="div" fz={8} c={'dimmed'} fw={500}>{rankSepValue}, {nodeSepValue}</Text>
      </Box>
    </Box>
  )
})
