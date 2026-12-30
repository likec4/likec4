import { HStack, styled } from '@likec4/styles/jsx'
import { useStore } from '@nanostores/react'
import { IconAlertTriangle, IconX } from '@tabler/icons-react'
import { $sharedLinkIssue } from '../state/open-shared-tab'
import { IconButton } from '../ui/buttons'

/**
 * Says that the shared link the user came by is not shown in full, until it is closed
 */
export function SharedLinkNotice() {
  const issue = useStore($sharedLinkIssue)
  return (
    // there from the start: a screen reader reads what appears in it
    <styled.div role="status" pointerEvents="none">
      {issue && (
        <HStack
          gap="2"
          paddingBlock="1"
          paddingInlineStart="3"
          paddingInlineEnd="1"
          layerStyle="surface.panel"
          pointerEvents="auto"
        >
          <IconAlertTriangle size={16} stroke={1.5} aria-hidden style={{ flex: 'none' }} />
          <styled.span textStyle="control">
            {issue === 'unreadable'
              ? 'This link is damaged, so only its view is open.'
              : 'The model has changed since this link was made. Some of it is gone.'}
          </styled.span>
          <IconButton aria-label="Close" onClick={() => $sharedLinkIssue.set(null)}>
            <IconX size={14} stroke={1.5} />
          </IconButton>
        </HStack>
      )}
    </styled.div>
  )
}
