import type { Action } from './useHitActions'
import { styled } from '@likec4/styles/jsx'
import { Kbd } from '@mantine/core'

/**
 * The keys of the search
 */
export function SearchFooter({ actions }: { actions: ReadonlyArray<Action> }) {
  return (
    <Footer>
      <span>
        <Kbd size="xs">↑</Kbd> <Kbd size="xs">↓</Kbd> Move
      </span>
      {actions[0] && (
        <span>
          <Kbd size="xs">↵</Kbd> {actions[0].label}
        </span>
      )}
      {actions[1] && (
        <styled.span hideBelow="sm">
          <Kbd size="xs">⌘↵</Kbd> {actions[1].label}
        </styled.span>
      )}
      <styled.span hideBelow="sm">
        <Kbd size="xs">→</Kbd> Actions
      </styled.span>
      <styled.span hideBelow="sm">
        <Kbd size="xs">Tab</Kbd> Scope
      </styled.span>
      <styled.span flex="1" />
      <span>
        <Kbd size="xs">Esc</Kbd> Close
      </span>
    </Footer>
  )
}

const Footer = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '3.5',
    flex: 'none',
    height: '[36px]',
    paddingInline: '3.5',
    borderTop: '[1px solid {colors.border.subtle}]',
    textStyle: 'caption',
    color: 'text.dimmed',
    '& > span': { whiteSpace: 'nowrap' },
  },
})
