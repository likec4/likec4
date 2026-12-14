import { css } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { container } from '@likec4/styles/patterns'

export { focusable } from './_shared.css'

export const whenContainerIsNarrow = `@container likec4-tree (max-width: 450px)`

export const treeRoot = css(
  container.raw({
    containerName: 'likec4-tree',
  }),
  {
    containerType: 'inline-size',
    px: '4',
    height: '100%',
    '& > *': {
      '--level-offset': '{spacing.sm}',
      [whenContainerIsNarrow]: {
        '--level-offset': '{spacing.xxs}',
      },
    },
  },
)
export const treeLabel = css({
  display: 'flex',
  alignItems: 'baseline',
  outline: 'none !important',
  gap: '1',
  [whenContainerIsNarrow]: {
    gap: '0',
  },
})

export const elementExpandIcon = css({
  color: 'text.dimmed',
  ['--ai-size']: '18px',
  [whenContainerIsNarrow]: {
    ['--ai-size']: '16px',
    marginLeft: '-2',
  },
})

export const ElementTitleAndId = styled('div', {
  base: {
    display: 'flex',
    flexDirection: 'row',
    flexWrap: 'nowrap',
    gap: 'xs',
    [whenContainerIsNarrow]: {
      flexDirection: 'column-reverse',
      alignItems: 'flex-start',
      gap: '0.5',
    },
  },
})

export const elementIcon = css({
  ['--likec4-icon-size']: '24px',
  [whenContainerIsNarrow]: {
    ['--likec4-icon-size']: '20px',
  },
})
