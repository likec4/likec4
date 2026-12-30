import { styled } from '@likec4/styles/jsx'
import { ActionIcon } from '@mantine/core'
import { useClipboard } from '@mantine/hooks'
import { type TablerIcon, IconAlertTriangle, IconCheck, IconShare } from '@tabler/icons-react'
import { TextButton } from '../ui/buttons'
import { useShareLink } from './share-link'

const title = 'Copy a link to this screen'

/**
 * Copies the link, and says how it went for a moment
 */
function useShare(): { Icon: TablerIcon; label: string; share: () => void } {
  const makeLink = useShareLink()
  const { copy, copied, error } = useClipboard({ timeout: 1500 })
  const share = () => copy(makeLink())
  switch (true) {
    case error !== null:
      return { Icon: IconAlertTriangle, label: 'Can’t copy', share }
    case copied:
      return { Icon: IconCheck, label: 'Copied', share }
    default:
      return { Icon: IconShare, label: 'Share', share }
  }
}

/**
 * Copies a link that opens the tab as it is on the screen now, and says so in its label
 */
export function ShareButton() {
  const { Icon, label, share } = useShare()
  return (
    <TextButton
      title={title}
      onClick={share}
      css={{ mdDown: { paddingInline: '0', aspectRatio: '1', justifyContent: 'center' } }}
    >
      <Icon size={16} stroke={1.5} aria-hidden />
      <styled.span aria-live="polite" mdDown={{ srOnly: true }}>{label}</styled.span>
    </TextButton>
  )
}

/**
 * The same for a layer over the shell, looks as the close button beside it
 */
export function ShareIconButton() {
  const { Icon, label, share } = useShare()
  return (
    <ActionIcon
      variant="default"
      title={title}
      onClick={e => {
        e.stopPropagation()
        share()
      }}
    >
      <Icon aria-hidden />
      <styled.span aria-live="polite" srOnly>{label}</styled.span>
    </ActionIcon>
  )
}
