import type { ReactNode, Ref } from 'react'
import type { ListItem } from './list-rows'
import { styled } from '@likec4/styles/jsx'
import { HitPreview } from './HitPreview'
import { GROUP_HITS } from './list-rows'

/**
 * What the active row is, beside the results. The active option is announced already: it is not a live region
 */
export function SearchPreview({ ref, item, actions, onClose }: {
  ref?: Ref<HTMLDivElement>
  item: ListItem | null
  /** The actions of the row, see `HitActions` */
  actions: ReactNode
  onClose: () => void
}) {
  return (
    <Preview ref={ref}>
      {item?.type === 'hit' && <HitPreview hit={item.hit} actions={actions} onClose={onClose} />}
      {item?.type === 'more' && (
        <>
          <styled.p margin="0" textStyle="control" color="text.dimmed">
            {`${item.group.hits.length} of ${item.group.total} ${
              GROUP_HITS[item.group.scope]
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
