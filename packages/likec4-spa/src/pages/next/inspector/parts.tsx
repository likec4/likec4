import type { LikeC4Model } from '@likec4/core/model'
import { IconRenderer, LikeC4Tag } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { type HTMLStyledProps, HStack, styled } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'

/**
 * Parts the inspectors share, with each other and with the previews of the search
 */

/** A button of the `button` recipe */
export const RecipeButton = styled('button', button)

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

/** A square of an element's color */
export function Swatch({ fill }: { fill: string }) {
  return (
    // on the line of the name: rows with a caption are aligned to the top
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true" style={{ flex: 'none', marginTop: 5 }}>
      <rect width="10" height="10" rx="2.5" fill={fill} />
    </svg>
  )
}

/**
 * The element's mark: its icon, or a square of its color with the first letter of its title
 */
export function ElementMark({ element, fill }: { element: LikeC4Model.Element; fill: string }) {
  if (element.icon && element.icon !== 'none') {
    return (
      <styled.span
        flex="none"
        boxSize="[32px]"
        borderRadius="sm"
        display="flex"
        alignItems="center"
        justifyContent="center"
        style={{ backgroundColor: `oklch(from ${fill} l c h / 80%)` }}>
        <IconRenderer
          element={{ id: element.id, title: element.title, icon: element.icon }}
          className={elementMarkIconClass} />
      </styled.span>
    )
  }
  return (
    <styled.span
      aria-hidden="true"
      flex="none"
      boxSize="[32px]"
      borderRadius="sm"
      display="flex"
      alignItems="center"
      justifyContent="center"
      fontWeight="semibold"
      color="white"
      style={{ backgroundColor: fill }}
    >
      {element.title.trim().charAt(0).toUpperCase()}
    </styled.span>
  )
}

const elementMarkIconClass = css({
  boxSize: '[22px]',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  '& :where(svg, img)': { width: '100%', height: 'auto', maxHeight: '100%' },
  '& img': { objectFit: 'contain' },
})

export const FactList = styled('dl', {
  base: {
    margin: '0',
    display: 'grid',
    gridTemplateColumns: '[minmax(64px, max-content) minmax(0, 1fr)]',
    columnGap: '3',
    rowGap: '1.5',
    alignItems: 'baseline',
    '& dd': { margin: '0', minWidth: '0' },
  },
})

/**
 * Rows of a section: they stand out of it by their own padding, so their text is on the edge of the titles
 */
export const RowList = styled('div', {
  base: {
    marginInline: '-2',
  },
})
