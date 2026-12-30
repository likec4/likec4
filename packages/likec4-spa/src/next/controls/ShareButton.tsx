import type { ReactElement } from 'react'
import { HStack, styled } from '@likec4/styles/jsx'
import { ActionIcon, HoverCard } from '@mantine/core'
import { useClipboard } from '@mantine/hooks'
import { type TablerIcon, IconAlertTriangle, IconCheck, IconLink, IconShare } from '@tabler/icons-react'
import { RecipeButton, TextButton } from '../ui/buttons'
import { isLocalAddress, useShareLink } from './share-link'

const explanation = 'Copies a link to this screen as you see it now: the view and your place in it, '
  + 'what is selected, and the open panels.'

const localWarning = 'You are on a local address: the link opens only on this computer, not for other people.'

/** The page does not change its host */
const isLocal = isLocalAddress(window.location.hostname)

/** For assistive technology: the card is out of the reach of the Tab key, and Share does the same */
const description = isLocal ? `${explanation} ${localWarning}` : explanation

type Share = {
  status: 'idle' | 'copied' | 'failed'
  share: () => void
}

/**
 * Copies the link, and says how it went for a moment
 */
function useShare(): Share {
  const makeLink = useShareLink()
  const { copy, copied, error } = useClipboard({ timeout: 1500 })
  const share = () => copy(makeLink())
  switch (true) {
    case error !== null:
      return { status: 'failed', share }
    case copied:
      return { status: 'copied', share }
    default:
      return { status: 'idle', share }
  }
}

const icons: Record<Share['status'], TablerIcon> = {
  idle: IconShare,
  copied: IconCheck,
  failed: IconAlertTriangle,
}

const labels: Record<Share['status'], string> = {
  idle: 'Share',
  copied: 'Copied',
  failed: 'Can’t copy',
}

/**
 * Copies a link that opens the tab as it is on the screen now, and says so in its label
 */
export function ShareButton() {
  const { status, share } = useShare()
  const Icon = icons[status]
  return (
    <ShareCard status={status} share={share}>
      <TextButton
        aria-description={description}
        onClick={share}
        css={{ mdDown: { paddingInline: '0', aspectRatio: '1', justifyContent: 'center' } }}
      >
        <Icon size={16} stroke={1.5} aria-hidden />
        <styled.span aria-live="polite" mdDown={{ srOnly: true }}>{labels[status]}</styled.span>
      </TextButton>
    </ShareCard>
  )
}

/**
 * The same for a layer over the shell, looks as the close button beside it
 */
export function ShareIconButton() {
  const { status, share } = useShare()
  const Icon = icons[status]
  return (
    <ShareCard status={status} share={share}>
      <ActionIcon
        variant="default"
        aria-description={description}
        onClick={e => {
          e.stopPropagation()
          share()
        }}
      >
        <Icon aria-hidden />
        <styled.span aria-live="polite" srOnly>{labels[status]}</styled.span>
      </ActionIcon>
    </ShareCard>
  )
}

/**
 * Shown when a share button is hovered or focused: what the link has, and the button to copy it
 */
function ShareCard({ status, share, children }: Share & { children: ReactElement }) {
  const Icon = status === 'idle' ? IconLink : icons[status]
  return (
    <HoverCard
      openDelay={300}
      closeDelay={150}
      position="bottom-end"
      width={300}
      floatingStrategy="fixed"
      interactive
      withinPortal>
      <HoverCard.Target>{children}</HoverCard.Target>
      {/* in a portal, but React brings its events to the layer the button is in */}
      <HoverCard.Dropdown
        onClick={e => e.stopPropagation()}
        onDoubleClick={e => e.stopPropagation()}>
        <styled.div display="flex" flexDirection="column" gap="3">
          <styled.div>
            <styled.div textStyle="control" fontWeight="medium">Share this screen</styled.div>
            <styled.p margin="0" marginTop="1" textStyle="body">{explanation}</styled.p>
          </styled.div>
          {isLocal && (
            <HStack
              gap="2"
              alignItems="flex-start"
              padding="2"
              borderRadius="sm"
              backgroundColor="status.warning.light"
              color="status.warning.light.text"
              fontSize="sm"
              lineHeight="sm"
            >
              <IconAlertTriangle size={16} stroke={1.5} aria-hidden style={{ flex: 'none', marginTop: 1 }} />
              <span>{localWarning}</span>
            </HStack>
          )}
          <RecipeButton variant="accent" onClick={share}>
            <Icon size={16} stroke={1.5} aria-hidden />
            {status === 'idle' ? 'Copy link' : labels[status]}
          </RecipeButton>
        </styled.div>
      </HoverCard.Dropdown>
    </HoverCard>
  )
}
