import { css } from '@likec4/styles/css'

export const rowClass = 'likec4-structure-row'

const guideColor = 'border.default'

export const tree = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '1',
  paddingTop: 'xs',
})

export const branch = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '1',
  marginLeft: '[18px]',
  paddingLeft: '[12px]',
  borderLeft: '[1px dashed]',
  borderColor: guideColor,
  [`& > .${rowClass}::before`]: {
    content: '""',
    position: 'absolute',
    left: '[-12px]',
    top: '[50%]',
    width: '[10px]',
    borderTop: '[1px dashed]',
    borderColor: guideColor,
  },
})

export const row = css({
  position: 'relative',
  display: 'flex',
  alignItems: 'center',
  gap: 'sm',
  width: 'full',
  padding: '[6px 10px 6px 6px]',
  rounded: 'md',
  border: '[1px solid transparent]',
  textAlign: 'left',
  transition: 'fast',
  cursor: 'pointer',
  '&:not([aria-current="true"]):hover': {
    background: 'surface.hover',
  },
  _focusVisible: {
    outlineWidth: 'strong',
    outlineStyle: 'solid',
    outlineColor: 'border.focus',
  },
  '&[data-role="sibling"]': {
    opacity: '0.7',
    _hover: {
      opacity: '1',
    },
  },
  '&[aria-current="true"]': {
    cursor: 'default',
    background: '[color-mix(in oklab, var(--likec4-palette-fill) 14%, transparent)]',
    borderColor: '[color-mix(in oklab, var(--likec4-palette-fill) 55%, transparent)]',
  },
})

export const icon = css({
  flex: '[0 0 24px]',
  boxSize: '[24px]',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  rounded: 'sm',
  '& svg, & img': {
    width: 'full',
    height: 'full',
    objectFit: 'contain',
  },
  '&.likec4-shape-icon': {
    padding: '1',
    background: '[var(--likec4-palette-fill)]',
    color: '[var(--likec4-palette-hiContrast)]',
  },
})

export const label = css({
  flex: '1',
  minWidth: '0',
})

export const title = css({
  fontSize: 'sm',
  fontWeight: 'medium',
  lineHeight: 'tight',
  color: 'text',
  truncate: true,
  '[aria-current="true"] &': {
    fontWeight: 'bold',
  },
})

export const meta = css({
  fontSize: 'xs',
  lineHeight: 'tight',
  color: 'text.dimmed',
  truncate: true,
})

export const chevron = css({
  flex: '[0 0 auto]',
  color: 'text.dimmed',
  opacity: '0',
  transition: 'fast',
  _groupHover: {
    opacity: '1',
  },
  _groupFocusVisible: {
    opacity: '1',
  },
  '[aria-current="true"] &': {
    visibility: 'hidden',
  },
})

export const empty = css({
  position: 'relative',
  fontSize: 'xs',
  color: 'text.dimmed',
  fontStyle: 'italic',
  padding: '[4px 6px]',
})

// `text.heading` on a gray fill: the dimmed count would drop below 4.5:1 there,
// and sibling rows are at 0.7 opacity (`text` would land at 4.49:1 in dark theme)
export const nestedCount = css({
  flexShrink: 0,
  textStyle: 'count',
  color: 'text.heading',
  paddingInline: '1.5',
  paddingBlock: '0.5',
  borderRadius: 'sm',
  backgroundColor: 'control',
})
