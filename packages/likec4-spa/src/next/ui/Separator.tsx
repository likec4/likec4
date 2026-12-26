import { styled } from '@likec4/styles/jsx'

/** A thin vertical line between groups of controls in a bar */
export const Separator = styled('span', {
  base: {
    flex: 'none',
    width: '[1px]',
    height: '[16px]',
    marginInline: '0.5',
    backgroundColor: 'border.subtle',
  },
})
