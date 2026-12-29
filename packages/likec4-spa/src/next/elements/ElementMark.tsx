import type { LikeC4Model } from '@likec4/core/model'
import { IconRenderer } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'

/**
 * The mark of an element (of the model, or of the deployment model): its icon, or a square of its color
 * with the first letter of its title
 */
export function ElementMark({ element, fill }: {
  element: LikeC4Model.Element | LikeC4Model.DeploymentElement
  fill: string
}) {
  const hasIcon = element.icon && element.icon !== 'none'
  return (
    <styled.span
      aria-hidden="true"
      flex="none"
      borderRadius="sm"
      display="flex"
      alignItems="center"
      justifyContent="center"
      style={{
        width: 40,
        height: 40,
        ...hasIcon ? {} : { backgroundColor: fill },
      }}
    >
      {hasIcon ?
        (
          <IconRenderer
            element={element}
            className={elementMarkIconClass} />
        ) :
        <styled.span fontWeight="semibold" color="white">{element.title.trim().charAt(0).toUpperCase()}</styled.span>}
    </styled.span>
  )
}

const elementMarkIconClass = css({
  boxSize: '[28px]',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  '& :where(svg, img)': { width: '100%', height: 'auto', maxHeight: '100%' },
  '& img': { objectFit: 'contain' },
})
