import type { ViewId } from '@likec4/core/types'
import type { OmittedHTMLProps } from '@likec4/styles/types'
import { createLink } from '@tanstack/react-router'
import { type ComponentProps, type ReactNode, useContext, useState } from 'react'
import { newTabId } from '../state/navigation'
import { type HomeProject, projectTab } from './home-data'
import { SavedTabsContext } from './saved-tabs'

/**
 * Link to a project in the docking shell: to its saved tab, if it has one, else to its index view in a new tab
 */
export function ProjectLink({ project, variant, children }: {
  project: HomeProject
  /** The card link covers the card; a row of the list is the link */
  variant: 'card' | 'row'
  children: ReactNode
}) {
  const [newTab] = useState(newTabId)
  const tab = projectTab(useContext(SavedTabsContext), project.id)
  return (
    <AnchorLink
      to="/project/$projectId/next/$viewId/"
      params={{ projectId: project.id, viewId: tab?.viewId ?? ('index' as ViewId) }}
      search={{ tab: tab?.id ?? newTab }}
      title={project.title}
      {...variant === 'card' ? { 'data-stretched': '' } : { 'data-row': '' }}
    >
      {children}
    </AnchorLink>
  )
}

/**
 * `createLink` gets a component with plain `<a>` props, not a Panda styled one (slow typecheck)
 */
function PlainAnchor(props: Omit<ComponentProps<'a'>, OmittedHTMLProps>) {
  return <a {...props} />
}

const AnchorLink = createLink(PlainAnchor)
