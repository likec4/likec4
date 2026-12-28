import { css } from '@likec4/styles/css'
export { focusable } from './_shared.css'

export const input = css({
  border: 'transparent',
  background: {
    base: 'transparent',
    _focusWithin: 'control !important',
    _groupHover: 'control.hover',
  },
})

export const pickviewBackdrop = css({
  position: 'absolute',
  inset: '0',
  width: '100%',
  height: '100%',
  backgroundColor: '[rgb(34 34 34 / 0.7)]',
  zIndex: '[902]',
  backdropFilter: 'auto',
  backdropBlur: '10px',
  _light: {
    backgroundColor: '[rgb(255 255 255 / 0.6)]',
  },
})
export const pickview = css({
  position: 'absolute',
  top: '[2rem]',
  left: '[50%]',
  width: '100%',
  maxWidth: '[600px]',
  minWidth: '[200px]',
  transform: 'translateX(-50%)',
  zIndex: '[903]',
})

export const pickviewGroup = css({
  marginTop: '2',
  '& + &': {
    marginTop: '[32px]',
  },
})

export const scrollArea = css({
  height: [
    '100%',
    '100cqh',
  ],
  '& .mantine-ScrollArea-viewport': {
    minHeight: '100%',
    '& > div': {
      minHeight: '100%',
      height: '100%',
    },
  },
})
