import type { EditorDock } from './editorDock'
import { styled } from '@likec4/styles/jsx'
import { hstack } from '@likec4/styles/patterns'
import { IconLayoutSidebar } from '@tabler/icons-react'
import { ColorSchemeToggle } from '../ColorSchemeToggle'
import { PlaygroundsMenu } from './PlaygroundsMenu'
import { ShareButton } from './ShareButton'
import { IconButton, LikeC4Mark, TextLink } from './ui'
import { UserButton } from './UserButton'

/**
 * Top bar of the playground, over the whole width.
 * Left: the editor toggle and the playground menu; right: docs, theme, sign in and share.
 */
export function Header({ editor }: { editor: EditorDock }) {
  const editorShown = editor.mode !== 'closed'
  return (
    <TopBar>
      <TopBarGroup gap="1.5">
        <IconButton
          type="button"
          aria-label={editorShown ? 'Hide editor' : 'Show editor'}
          {...editorShown && { 'aria-pressed': 'true' }}
          onClick={editor.toggle}
        >
          <IconLayoutSidebar size={16} stroke={1.5} />
        </IconButton>
        <a href="https://likec4.dev/" target="_blank" rel="noreferrer" aria-label="LikeC4 website">
          <LikeC4Mark />
        </a>
        <PlaygroundsMenu />
      </TopBarGroup>

      <TopBarGroup flex="none">
        <TextLink href="https://likec4.dev/tutorial/" target="_blank" rel="noreferrer" hideBelow="sm">
          Docs
        </TextLink>
        <ColorSchemeToggle />
        <UserButton />
        <ShareButton />
      </TopBarGroup>
    </TopBar>
  )
}

const TopBar = styled('header', {
  base: {
    position: 'absolute',
    top: '2',
    left: '2',
    right: '2',
    zIndex: '[2]',
    height: '[36px]',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '2',
    paddingInline: '1.5',
    minWidth: '0',
  },
})

const TopBarGroup = styled('div', {
  base: hstack.raw({
    gap: '1',
    minWidth: '0',
  }),
})
