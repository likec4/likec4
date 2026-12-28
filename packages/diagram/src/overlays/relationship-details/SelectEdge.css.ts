import { css, cx } from '@likec4/styles/css'

const edgeEnpoint = css.raw({
  display: 'inline-flex',
  alignItems: 'center',
  padding: '[6px 2px 0 2px]',
  '& .mantine-Text-root': {
    color: 'text/90',
    fontSize: 'xs',
    fontWeight: 'medium',
    lineHeight: 'xs',
  },
})

export const edgeSource = css({
  paddingLeft: '1',
  gridColumn: 1,
}, edgeEnpoint)

export const arrowIcon = css({
  color: 'text',
})

export const edgeArrow = css({
  gridColumn: 2,
}, edgeEnpoint)

export const edgeTarget = css({
  gridColumn: 3,
  paddingRight: '1',
}, edgeEnpoint)

const edgeLabelclass = 'likec4-edge-label'
export const edgeLabel = cx(
  edgeLabelclass,
  css({
    display: 'grid',
    gridColumnStart: 1,
    gridColumnEnd: 4,
    borderBottomWidth: 'default',
    borderBottomStyle: 'solid',
    borderBottomColor: 'border.default',
    marginBottom: '0',
    padding: '[0 4px 5px 4px]',
    width: '100%',
    '& .mantine-Text-root': {
      textStyle: 'caption',
      lineHeight: 'xs',
    },
  }),
)

export const edgeRow = css({
  display: 'contents',
  [`&:last-child .${edgeLabelclass}`]: {
    borderBottom: 'none',
    marginBottom: '0',
  },
  '& > *': {
    transitionProperty: 'common',
    transition: 'medium',
  },
  '&:is(:hover, [data-selected=true]) > *': {
    transitionProperty: 'common',
    transition: 'medium',
    cursor: 'pointer',
    backgroundColor: 'surface.hover',
  },
})

export const edgeGrid = css({
  display: 'grid',
  gridTemplateColumns: '1fr 30px 1fr',
  gridAutoRows: '[min-content max-content]',
  gap: '0',
  alignItems: 'stretch',
})

export const edgeDataGrid = css({
  display: 'grid',
  gridTemplateColumns: 'min-content 1fr',
  gridAutoRows: '[min-content max-content]',
  gap: '[10px 12px]',
  alignItems: 'baseline',
  justifyItems: 'start',
})

export const scrollArea = css({
  maxHeight: [
    '[70vh]',
    '[calc(100cqh - 70px)]',
  ],
})
