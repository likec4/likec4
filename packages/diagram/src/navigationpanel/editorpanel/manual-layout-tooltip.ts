import type { TooltipProps } from '@mantine/core'

/**
 * The tooltip of the button is hidden while its popover is open
 */
export function manualLayoutTooltipProps(isPopoverOpen: boolean): Pick<TooltipProps, 'opened'> {
  return isPopoverOpen ? { opened: false } : {}
}
