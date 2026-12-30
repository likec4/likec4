import type { PropsWithChildren } from 'react'
import type { EditableNode } from './hooks'
import { Box, HStack, Txt } from '@likec4/styles/jsx'
import { useStore } from '@nanostores/react'
import { DockHeadButton } from '../ui/dock'
import { Hidden } from '../ui/visible-or-hidden'
import { $editTab } from './edit-tab'
import { ElementStyle } from './ElementStyle'

/**
 * The tabs of an inspector in a dock while its node can be edited, the last in its head (`StickyHead`, divided).
 * As the tabs of the left dock: they share the width, as far from the edges
 */
export function EditTabs() {
  const current = useStore($editTab)
  return (
    <HStack role="tablist" aria-label="Inspector" gap="1" marginTop="3" marginInline="-2.5">
      <DockHeadButton role="tab" aria-selected={current === 'styles'} onClick={() => $editTab.set('styles')}>
        Edit styles
      </DockHeadButton>
      <DockHeadButton role="tab" aria-selected={current === 'details'} onClick={() => $editTab.set('details')}>
        Details
      </DockHeadButton>
    </HStack>
  )
}

/**
 * What is under the head of an inspector (the children). While the node can be edited, it is under
 * the tab "Details", and stays as it was left; the other tab has the styles of the node and nothing else
 *
 * @param node null when there is nothing to edit: no tabs, only the children
 */
export function EditableContent({ node, children }: PropsWithChildren<{ node: EditableNode | null }>) {
  const showsStyles = useStore($editTab) === 'styles' && node !== null
  return (
    <>
      {showsStyles && (
        <>
          <Txt caption marginTop="3" marginBottom="3">Only in this view</Txt>
          <ElementStyle key={node.id} node={node} />
        </>
      )}
      <Hidden when={showsStyles}>
        {/* clear of the line under the tabs */}
        {node && <Box paddingTop="2" />}
        {children}
      </Hidden>
    </>
  )
}
