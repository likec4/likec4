import { css } from '@likec4/styles/css'
import { HStack, styled } from '@likec4/styles/jsx'
import { Button, ScrollArea } from '@mantine/core'
import { IconPlayerSkipBackFilled, IconPlayerSkipForwardFilled } from '@tabler/icons-react'
import { pick } from 'remeda'
import { useDiagram } from '../../../hooks/safeContext'
import { ActiveTrail } from './ActiveTrail'
import { CurrentStep } from './CurrentStep'
import { recessionOf, shadedPanelBg } from './depth-of-field'
import { useOutlineHost } from './OutlineHost'
import { OutlineNodes } from './OutlineNodes'
import { useSelectContext } from './StoreProvider'

/** Prev/next controls (unless the host has them), the "you are here" trail, and the steps: all, or the current one. */
export const OutlineBody = () => {
  const { controls, steps } = useOutlineHost()
  const { activeStep, next, prev, tree, ancestors } = useSelectContext(s => ({
    activeStep: s.activeStep,
    prev: s.prev,
    next: s.next,
    tree: s.outlineTree,
    ancestors: s.ancestors,
  }))
  const diagram = useDiagram()
  const activeDepth = ancestors.length

  return (
    <>
      {controls && (
        <HStack
          css={{
            justifyContent: 'space-between',
            alignItems: 'center',
            width: '100%',
            paddingInline: '2.5',
            paddingTop: '2',
            paddingBottom: '1',
          }}
        >
          <styled.div
            css={{
              flex: '1',
              textStyle: 'caption',
              fontWeight: 'medium',
              userSelect: 'none',
            }}>
            Outline
          </styled.div>
          <Button
            tabIndex={-1}
            size="compact-xs"
            variant="light"
            className={css({ fontSize: 'xs' })}
            leftSection={<IconPlayerSkipBackFilled size={10} />}
            onClick={() => prev && diagram.walkthroughStep({ step: prev })}
            disabled={!prev}>
            Back
          </Button>
          <Button
            tabIndex={-1}
            size="compact-xs"
            variant="light"
            className={css({ fontSize: 'xs' })}
            rightSection={<IconPlayerSkipForwardFilled size={10} />}
            onClick={() => next && diagram.walkthroughStep({ step: next })}
            disabled={!next}
          >
            Next
          </Button>
        </HStack>
      )}
      <ActiveTrail ancestors={ancestors} tree={tree} />
      {steps === 'current' ? <CurrentStep /> : (
        <ScrollArea
          type="auto"
          overscrollBehavior="contain"
          scrollbars="y"
          offsetScrollbars={'present'}
          // Leave the panel's right edge to the resize handle, so it doesn't cover the scrollbar
          // (a host has its handle outside)
          className={css(
            { flex: '1', width: '100%', alignSelf: 'flex-start', minHeight: '0' },
            controls && { width: '[calc(100% - 6px)]' },
          )}
          classNames={{
            viewport: css(shadedPanelBg, {
              paddingInline: '2',
              paddingBottom: '4',
              transitionProperty: 'background',
              transition: 'slow',
            }),
          }}
          style={{
            ['--seq-r' as string]: recessionOf(0, activeDepth),
            ['--seq-badge-bg' as string]: 'var(--colors-primary-body)',
            ['--seq-badge-fg' as string]: 'var(--colors-primary-text)',
          }}
        >
          <OutlineNodes
            nodes={tree}
            depth={0}
            activeStep={activeStep}
            activeDepth={activeDepth}
          />
        </ScrollArea>
      )}
    </>
  )
}
