import type { DocSummary } from '@likec4/core/types'
import type { CSSProperties } from 'react'
import { docSearch } from '../state/navigation'
import { RowLink } from './rows'

/** A doc of a list: it opens over the view of the tab, the one open is marked */
export function DocLink({ doc, style }: { doc: DocSummary; style?: CSSProperties }) {
  return (
    <RowLink
      from="/project/$projectId/next/$viewId"
      to="./"
      search={docSearch(doc.id)}
      // the path tells docs of the same title apart
      title={doc.id}
      activeProps={{ 'aria-current': 'page' }}
      {...style && { style }}
    >
      <span>{doc.title}</span>
    </RowLink>
  )
}
