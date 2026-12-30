import { css } from '@likec4/styles/css'
import { ActionIcon } from '@mantine/core'
import { IconMaximize, IconMinimize } from '@tabler/icons-react'

const button = css({
  position: 'absolute',
  top: '2',
  right: '2',
  zIndex: '[1]',
  transition: 'fast',
  // Touch screens have no hover, so the button is always visible there
  '@media (hover: hover)': {
    opacity: '0',
    _groupHover: { opacity: '1' },
    _focusVisible: { opacity: '1' },
  },
})

type FullscreenButtonProps = {
  fullscreen: boolean
  onClick: () => void
}

/**
 * Appears when the parent with the class `group` is hovered.
 * Not rendered if the browser, or the page that contains the iframe, doesn't allow full screen.
 */
export function FullscreenButton({ fullscreen, onClick }: FullscreenButtonProps) {
  if (!document.fullscreenEnabled) {
    return null
  }
  return (
    <ActionIcon
      className={button}
      size="md"
      variant="default"
      onClick={onClick}
      aria-label={fullscreen ? 'Exit full screen' : 'View full screen'}
    >
      {fullscreen ? <IconMinimize stroke={1.5} /> : <IconMaximize stroke={1.5} />}
    </ActionIcon>
  )
}
