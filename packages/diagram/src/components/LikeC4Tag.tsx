import type { HTMLStyledProps } from '@likec4/styles/jsx'
import { styled } from '@likec4/styles/jsx'
import { likec4tag } from '@likec4/styles/recipes'

export type LikeC4TagProps = {
  tag: string
} & Omit<HTMLStyledProps<'span'>, 'children' | 'color' | 'background' | 'backgroundColor' | 'translate'>

const Recipe = styled('span', likec4tag)

export function LikeC4Tag({ tag, ...props }: LikeC4TagProps) {
  if (tag.startsWith('#')) {
    tag = tag.substring(1)
  }
  return (
    <Recipe {...props} data-likec4-tag={tag}>
      <span>#</span>
      <span>{tag}</span>
    </Recipe>
  )
}
