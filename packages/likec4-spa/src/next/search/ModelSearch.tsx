import { useHotkeys } from '@mantine/hooks'
import { AnimatePresence } from 'motion/react'
import { selectDockShell, useShellSelector } from '../state/ctx'
import { useShellActions } from '../state/useShellActions'
import { SearchDialog } from './SearchDialog'

const selectSearchOpen = selectDockShell(d => d.search)

/**
 * The search of the model, over the shell: ⌘K or / opens it, as the search button does.
 * The diagram recedes behind it (see `RelationshipsLayer`).
 */
export function ModelSearch() {
  const open = useShellSelector(selectSearchOpen)
  const { openSearch, closeSearch } = useShellActions()
  useHotkeys(
    open ? [] : [
      ['mod+k', () => openSearch(), { preventDefault: true }],
      ['/', () => openSearch(), { preventDefault: true }],
    ],
  )
  // it stays while it plays its exit
  return (
    <AnimatePresence>
      {open && <SearchDialog key="search" onClose={last => closeSearch({ last })} />}
    </AnimatePresence>
  )
}
