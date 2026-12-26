import type { ReactNode } from 'react'
import type { ListItem } from './list-rows'
import { styled } from '@likec4/styles/jsx'
import { HitPreview } from './HitPreview'
import { SCOPE_LABELS } from './list-rows'

/**
 * What the active row is, beside the results. The active option is announced already: it is not a live region
 */
export function SearchPreview({ item, actions, onClose }: {
  item: ListItem | null
  /** The actions of the row, see `HitActions` */
  actions: ReactNode
  onClose: () => void
}) {
  return (
    <Preview>
      {item?.type === 'hit' && <HitPreview hit={item.hit} actions={actions} onClose={onClose} />}
      {item?.type === 'more' && (
        <>
          <styled.p margin="0" textStyle="control" color="text.dimmed">
            {`${item.group.hits.length} of ${item.group.total} ${
              SCOPE_LABELS[item.group.scope].toLowerCase()
            } are shown here. Show all of them in their own scope, or press Tab to switch scopes.`}
          </styled.p>
          {actions}
        </>
      )}
    </Preview>
  )
}

const Preview = styled('div', {
  base: {
    flex: '1',
    minWidth: '0',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    paddingBlock: '5',
    paddingInline: '6',
    display: 'flex',
    flexDirection: 'column',
    smDown: { display: 'none' },
  },
})
