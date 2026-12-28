import type { MouseEvent } from 'react'
import { useDiagram } from '@likec4/diagram'
import { type XYStoreState, useXYFlow, useXYStore } from '@likec4/diagram/custom'
import { styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { IconMaximize, IconMinus, IconPlus } from '@tabler/icons-react'
import { createPortal } from 'react-dom'
import { selectTabSnapshot, useTabSelector } from '../state/ctx'
import { selectIsCovered } from '../state/tab.selectors'
import { IconButton } from '../ui/buttons'

// the relationships browser and the relationship details are over the diagram, with a canvas of their own
const selectCovered = selectTabSnapshot(selectIsCovered)

// each a primitive: panning changes the store on every frame
const selectPercent = (s: XYStoreState) => Math.round(s.transform[2] * 100)

const selectIsMin = (s: XYStoreState) => s.transform[2] <= s.minZoom

const selectIsMax = (s: XYStoreState) => s.transform[2] >= s.maxZoom

// React events go up the React tree, not the DOM one: through the portal to the canvas,
// where a double click fits the diagram
const stopPropagation = (e: MouseEvent) => e.stopPropagation()

/**
 * Zoom out, the current zoom, zoom in and fit of the diagram.
 * They need the React Flow store of the canvas, so they render inside it (`ShellDiagram`), and show through
 * a portal in the free center of the shell, beside the left dock: the canvas itself is under the docks.
 */
export function ZoomControls({ slot }: { slot: HTMLElement | null }) {
  const covered = useTabSelector(selectCovered)
  return slot && !covered ? createPortal(<ZoomPanel />, slot) : null
}

const PercentButton = styled('button', {
  base: unstyledButton.raw({
    layerStyle: 'button.default',
    textStyle: 'control',
    fontWeight: 'medium',
    fontVariantNumeric: 'tabular-nums',
    height: 'control.xs',
    minWidth: '[44px]',
    paddingInline: '1',
    borderRadius: 'sm',
  }),
}, {
  defaultProps: { type: 'button' },
})

function ZoomPanel() {
  const diagram = useDiagram()
  const { zoomIn, zoomOut, zoomTo, getViewport } = useXYFlow()
  const percent = useXYStore(selectPercent)
  const isMin = useXYStore(selectIsMin)
  const isMax = useXYStore(selectIsMax)

  // the percent goes to 100%, and from there back to the whole diagram
  const isActualSize = percent === 100
  const percentAction = isActualSize ? 'Fit diagram' : 'Zoom to 100%'

  const zoom = async (change: (options: { duration: number }) => Promise<boolean>) => {
    await change({ duration: 200 })
    // React Flow reports it as a move by code, and the diagram would fit itself again when a dock opens
    diagram.send({ type: 'xyflow.viewportMoved', viewport: getViewport(), manually: true })
  }

  // At its limit a button stays focusable: a disabled one drops the focus,
  // and with it the zoom shortcuts of the diagram (they get here through the portal)
  const zoomButton = (label: string, atLimit: boolean, change: typeof zoomIn) => ({
    'type': 'button',
    'aria-label': label,
    'title': label,
    // `data-disabled` for the styles, `aria-disabled` for assistive technologies
    ...atLimit && { 'aria-disabled': true, 'data-disabled': '' },
    'onClick': () => {
      if (!atLimit) {
        void zoom(change)
      }
    },
  } as const)

  return (
    <styled.div
      role="group"
      aria-label="Zoom"
      layerStyle="surface.panel"
      display="flex"
      alignItems="center"
      gap="0.5"
      paddingBlock="0.5"
      paddingInline="1"
      pointerEvents="auto"
      onClick={stopPropagation}
      onDoubleClick={stopPropagation}
    >
      <IconButton {...zoomButton('Zoom out', isMin, zoomOut)}>
        <IconMinus size={16} />
      </IconButton>
      <PercentButton
        aria-label={`${percent}%, ${percentAction}`}
        title={percentAction}
        onClick={() => isActualSize ? diagram.fitDiagram() : zoom(options => zoomTo(1, options))}
      >
        {percent}%
      </PercentButton>
      <IconButton {...zoomButton('Zoom in', isMax, zoomIn)}>
        <IconPlus size={16} />
      </IconButton>
      <IconButton
        type="button"
        aria-label="Fit diagram"
        title="Fit diagram"
        // the diagram fits itself: it knows what the docks take
        onClick={() => diagram.fitDiagram()}
      >
        <IconMaximize size={16} />
      </IconButton>
    </styled.div>
  )
}
