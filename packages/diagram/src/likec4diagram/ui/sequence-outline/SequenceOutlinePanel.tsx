import { vstack } from '@likec4/styles/patterns'
import { AnimatePresence, LayoutGroup, m, MotionConfig } from 'motion/react'
import { memo } from 'react'
import { PortalToContainer } from '../../../components/PortalToContainer'
import { SEQ_TRANSITION } from './motion'
import { OutlineBody } from './OutlineBody'
import { OutlineHeader } from './OutlineHeader'
import { OutlinePanelResizeHandle } from './OutlinePanelResizeHandle'
import { StoreProvider, useOutlinePanelWidth } from './StoreProvider'

/**
 * Side panel shown while a dynamic view walkthrough is running: the view title and progress,
 * the trail of fragments the current step sits in, and the outline of every step.
 * Docked to the left edge of the diagram.
 */
export const SequenceOutlinePanel = memo(() => {
  return (
    <StoreProvider>
      <PortalToContainer>
        <MotionConfig transition={SEQ_TRANSITION}>
          <LayoutGroup>
            <AnimatePresence>
              <SequenceOutlinePanelShell>
                <OutlineHeader />
                <OutlineBody />
              </SequenceOutlinePanelShell>
            </AnimatePresence>
          </LayoutGroup>
        </MotionConfig>
      </PortalToContainer>
    </StoreProvider>
  )
})
SequenceOutlinePanel.displayName = 'SequenceOutlinePanel'

/**
 * The walkthrough outline without a panel of its own, for a host that places it outside the canvas
 * (with `enableWalkthroughOutline` off). Fills its parent, renders nothing while no walkthrough runs.
 * Must be rendered inside the diagram providers.
 *
 * `controls: false` leaves out its own step buttons and close button, for a host that has its own.
 */
export const SequenceOutline = memo(({ controls = true }: { controls?: boolean | undefined }) => {
  return (
    <StoreProvider>
      <MotionConfig transition={SEQ_TRANSITION}>
        <LayoutGroup>
          <div
            className={vstack({
              gap: '0',
              padding: '0',
              width: '100%',
              height: '100%',
              minHeight: '0',
              overflow: 'hidden',
            })}
          >
            <OutlineHeader closable={controls} />
            <OutlineBody stepButtons={controls} />
          </div>
        </LayoutGroup>
      </MotionConfig>
    </StoreProvider>
  )
})
SequenceOutline.displayName = 'SequenceOutline'

const SequenceOutlinePanelShell = ({ children }: { children: React.ReactNode }) => {
  const outlinePanelWidth = useOutlinePanelWidth()
  return (
    <m.div
      layout="position"
      // docked to the left edge: no panel shadow
      data-docked
      className={vstack({
        position: 'absolute',
        top: '0',
        left: '0',
        layerStyle: 'surface.panel',
        rounded: '0',
        gap: '0',
        padding: '0',
        pointerEvents: 'all',
        // Keep in sync with fitBoundsInViewport (machine.actions.layout.ts)
        maxWidth: '[85cqw]',
        height: '100cqh',
        maxHeight: '100cqh',
        cursor: 'default',
        overflow: 'hidden',
      })}
      style={{
        width: outlinePanelWidth,
      }}
      initial={{ opacity: 0.5, translateX: -40 }}
      animate={{ opacity: 1, translateX: 0 }}
      exit={{ opacity: 0, translateX: -40 }}
    >
      {children}
      <OutlinePanelResizeHandle width={outlinePanelWidth} />
    </m.div>
  )
}
