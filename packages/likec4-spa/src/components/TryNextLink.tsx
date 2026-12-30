import type { ProjectId, ViewId } from '@likec4/core/types'
import { css, cx } from '@likec4/styles/css'
import { button } from '@likec4/styles/recipes'
import { Link } from '@tanstack/react-router'
import { isDevelopment, tryNext } from 'likec4:app-config'

const className = button({ variant: 'outline', size: 'md' })

// narrower, the header with it covers the search in the navigation panel of the diagram
const inHeaderClass = cx(className, css({ hideBelow: 'lg' }))

const LABEL = 'Try new UI'

/**
 * From a page of the classic UI to the same place in the next version (the docking shell):
 * the view, or the workspace overview without one.
 * Only on the dev server: visitors of a published site see the next version if its owner turned it on (`tryNext`),
 * and then the app opens it itself
 */
export function TryNextLink({ view }: {
  view?: { projectId: ProjectId; viewId: ViewId }
}) {
  if (tryNext || !isDevelopment) {
    return null
  }
  if (!view) {
    return <Link to="/next/" className={className}>{LABEL}</Link>
  }
  return (
    <Link
      to="/project/$projectId/next/$viewId/"
      params={view}
      // what is open over the diagram (a comparison, the relationships) the shell keeps in its tabs, not in the URL
      search={({ theme, dynamic }) => ({ theme, dynamic })}
      className={inHeaderClass}
    >
      {LABEL}
    </Link>
  )
}
