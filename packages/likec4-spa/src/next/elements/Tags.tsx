import { LikeC4Tag } from '@likec4/diagram'
import { type HTMLStyledProps, HStack } from '@likec4/styles/jsx'

export function Tags({ tags, ...props }: { tags: ReadonlyArray<string> } & HTMLStyledProps<'div'>) {
  if (tags.length === 0) {
    return null
  }
  return (
    <HStack
      gap="1"
      flexWrap="wrap"
      marginTop="2"
      marginBottom="0"
      padding="0"
      aria-label="Tags"
      {...props}>
      {tags.map(tag => <LikeC4Tag key={tag} tag={tag} />)}
    </HStack>
  )
}
