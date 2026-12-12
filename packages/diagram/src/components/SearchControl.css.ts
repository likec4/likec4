import { css } from '@likec4/styles/css'

export const root = css({
  height: 'control.sm',
  paddingLeft: 'sm',
  paddingRight: '1',
  borderRadius: 'sm',
  // TODO
  // color: fallbackVar('var(--search-color)', 'mantine.placeholder)',
  border: 'default',
  borderColor: {
    base: 'border.default',
    _hover: 'border.strong',
  },
  cursor: 'pointer',
  background: {
    base: 'surface.default',
    _hover: 'surface.hover',
  },

  width: '100%',
  '& .tabler-icon': {
    color: 'text',
  },

  transition: {
    base: 'fast',
    _whenPanning: 'none !important',
  },
  boxShadow: {
    base: 'xs',
    _hover: 'sm',
    _whenPanning: 'none !important',
  },
})

export const placeholder = css({
  textStyle: 'control',
  color: 'text.subtle',
  paddingRight: '2.5', // 10px
  flex: '1',
  sm: {
    paddingRight: '[30px]',
  },
  md: {
    paddingRight: '[50px]',
  },
})

export const shortcut = css({
  textStyle: 'count',
  lineHeight: 'tight',
  padding: '[4px 7px]',
  borderRadius: 'sm',
  border: 'subtle',
  transition: 'fast',
  // on the hovered control the dimmed count drops below 4.5:1
  color: {
    _groupHover: 'text',
  },
  backgroundColor: {
    base: 'surface.sunken',
    _groupHover: 'control',
  },
})
