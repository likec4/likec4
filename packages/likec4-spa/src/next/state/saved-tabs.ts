import { deepEqual } from 'fast-equals'
import { atom, onMount } from 'nanostores'
import { type SavedTab, SavedTabsStorage } from './tab.state'

/**
 * The tabs of the shell, as it saved them last. Read from the session storage on the first use.
 *
 * The shell saves its tabs when it stops, and that is after the page that takes its place has rendered:
 * follow the store, a value read once may be of the visit before.
 */
export const $savedTabs = atom<ReadonlyArray<SavedTab>>([])
$savedTabs.eq = deepEqual

onMount($savedTabs, () => {
  $savedTabs.set(SavedTabsStorage.read())
})

/**
 * Saves the tabs of the shell, for the workspace overview and for the next start of the shell
 */
export function saveTabs(tabs: ReadonlyArray<SavedTab>): void {
  SavedTabsStorage.write(tabs)
  $savedTabs.set(tabs)
}
