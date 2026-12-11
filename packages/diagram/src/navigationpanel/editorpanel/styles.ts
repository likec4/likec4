import { css } from '@likec4/styles/css'

export const navigationButtons = css({
  gap: 'xxs',
  _empty: {
    display: 'none',
  },
})

export const panel = css({
  top: 'md',
  left: 'md',
  margin: '0',
  pointerEvents: 'none',
  '& :where(button, .action-icon, [role=\'dialog\'])': {
    pointerEvents: 'all',
  },
  ['& .action-icon']: {
    ['--ai-size']: '2rem',
  },
  ['& .tabler-icon']: {
    boxSize: '[65%]',
  },
  _reduceGraphics: {
    '& .action-icon': {
      '--ai-radius': '0px',
    },
  },
})

export const actionIconGroup = css({
  shadow: {
    base: 'md',
    _whenPanning: 'none',
  },
})

export const autolayoutIcon = css({
  ['& .tabler-icon']: {
    boxSize: '[65%]',
  },
})

export const autolayoutButton = css({
  flex: '[1 1 40%]',
  textAlign: 'center',
  paddingBlock: '1',
  paddingInline: '1.5',
  fontSize: 'xs',
  lineHeight: 'xs',
  color: {
    base: 'control.text',
    _hover: 'control.text.hover',
  },
  zIndex: 'base',
})

/**
 * Marks the selected option: the gray "on" fill of a control
 */
export const autolayoutIndicator = css({
  backgroundColor: 'control',
  borderRadius: 'sm',
  border: 'default',
  borderColor: 'border.default',
})

export const autolayoutLabel = css({
  display: 'block',
  textStyle: 'caption',
})

export const spacingSliderBody = css({
  position: 'relative',
  borderRadius: 'sm',
  backgroundColor: 'surface.sunken',
  borderWidth: 'default',
  borderStyle: 'solid',
  borderColor: 'surface.sunken.border',
})

export const spacingSliderThumb = css({
  position: 'absolute',
  boxSize: '[8px]',
  border: `strong`,
  borderColor: 'border.strong',
  borderRadius: 'sm',
  transform: 'translate(-50%, -50%)',
})

export const spacingSliderValue = css({
  textStyle: 'count',
})
