import type { ThemeColor } from '@likec4/core/types'
import { styled } from '@likec4/styles/jsx'
import { themeFill } from './theme-fill'

export function ColorValue({ value, color }: { value: string; color: ThemeColor }) {
  return (
    <ColorValueBox>
      <Dot style={{ background: themeFill(color) }} />
      {value}
    </ColorValueBox>
  )
}

export const Dot = styled('span', {
  base: {
    flex: 'none',
    width: '[7px]',
    height: '[7px]',
    borderRadius: '[50%]',
  },
})

const ColorValueBox = styled('span', {
  base: {
    flex: 'none',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1.5',
    textStyle: 'caption',
  },
})
