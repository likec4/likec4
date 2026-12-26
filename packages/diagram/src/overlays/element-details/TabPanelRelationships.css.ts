import { css } from '@likec4/styles/css'

export const fqn = css({
  display: 'inline-block',
  fontSize: 'sm',
  fontWeight: 'medium',
  whiteSpace: 'nowrap',
  padding: '[3px 6px]',
  borderRadius: 'xs',
  background: `var(--likec4-palette-fill)/75`,
  lineHeight: '[1.2]',
  color: 'var(--likec4-palette-hiContrast)',
})

export const relationshipStat = css({
  backgroundColor: 'surface.sunken',
  [`&[data-missing]`]: {
    color: 'status.warning.light.text',
    backgroundColor: 'status.warning.light',
    borderColor: 'status.warning.light.text/20',
  },
})

export const relationshipStatTitle = css({
  textStyle: 'caption',
  lineHeight: '1',
  '[data-missing] &': {
    color: 'inherit',
  },
})

export const relationshipStatValue = css({
  fontSize: 'xl',
  fontWeight: 'medium',
  lineHeight: '1',
})

export const arrowIcon = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  boxSize: '[22px]',
  color: 'text.dimmed',
})

export const hiddenRelationships = css({
  display: 'flex',
  alignItems: 'center',
  gap: '1.5',
  flexWrap: 'nowrap',
  fontSize: 'sm',
  color: 'status.warning.light.text',
})

export const xyflow = css({
  flex: '[1 1 100%]',
  position: 'relative',
  width: '100%',
  height: '100%',
  background: 'surface.sunken',
  border: 'default',
  borderRadius: 'sm',
  // _light: {
  //   borderColor: 'mantine.gray[3]',
  //   background: 'mantine.gray[1]',
  // },
})

export const panelScope = css({
  _before: {
    content: '"scope:"',
    position: 'absolute',
    top: '0',
    left: '2',
    fontSize: 'xs',
    lineHeight: '1',
    color: 'text.dimmed',
    transform: 'translateY(-100%) translateY(-2px)',
  },
  '& .mantine-SegmentedControl-root': {
    backgroundColor: 'control',
  },
})

export const edgeNum = css({
  display: 'inline-block',
  fontSize: 'xl',
  fontWeight: 'bold',
  padding: '[1px 5px]',
  minWidth: '[24px]',
  textAlign: 'center',
  borderRadius: 'sm',
  background: 'surface.sunken',
  color: 'text.default',
  [`&[data-zero]`]: {
    color: 'text.dimmed',
  },
  [`&[data-missing]`]: {
    color: 'status.warning.light.text',
    background: 'status.warning.light',
  },
})
