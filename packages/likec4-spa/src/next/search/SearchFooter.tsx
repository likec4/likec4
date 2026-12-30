import type { PropsWithChildren, ReactNode } from 'react'
import type { Action } from './useHitActions'
import { HStack, styled } from '@likec4/styles/jsx'
import { type KeySign, Key } from '../ui/keys'

/** The keys of an action, each as its own cap */
const ACTION_KEYS: Record<Action['keys'], ReadonlyArray<KeySign>> = {
  '↵': ['enter'],
  '⌘↵': ['command', 'enter'],
  '⌥↵': ['option', 'enter'],
}

/**
 * The keys of the search: what moves in it, and what the first two actions of the active row are on
 */
export function SearchFooter({ actions }: { actions: ReadonlyArray<Action> }) {
  const [first, second] = actions
  return (
    <Footer>
      <Hint keys={<Signs signs={['up', 'down']} />}>Move</Hint>
      {first && <Hint keys={<Signs signs={ACTION_KEYS[first.keys]} />}>{first.label}</Hint>}
      {second && <Hint wide keys={<Signs signs={ACTION_KEYS[second.keys]} />}>{second.label}</Hint>}
      <Hint wide keys={<Key sign="right" />}>Actions</Hint>
      <Hint wide keys={<Key>Tab</Key>}>Scope</Hint>
      <styled.span flex="1" />
      <Hint keys={<Key>Esc</Key>}>Close</Hint>
    </Footer>
  )
}

function Signs({ signs }: { signs: ReadonlyArray<KeySign> }) {
  return <>{signs.map(sign => <Key key={sign} sign={sign} />)}</>
}

/** Keys, and what they do. A `wide` one is only shown where there is room for it */
function Hint({ keys, wide = false, children }: PropsWithChildren<{ keys: ReactNode; wide?: boolean }>) {
  return (
    <HStack gap="1.5" flex="none" whiteSpace="nowrap" {...wide && { hideBelow: 'sm' }}>
      <HStack gap="0.5">{keys}</HStack>
      {children}
    </HStack>
  )
}

const Footer = styled('div', {
  base: {
    display: 'flex',
    alignItems: 'center',
    gap: '4',
    flex: 'none',
    height: '[36px]',
    paddingInline: '3.5',
    borderTop: '[1px solid {colors.border.subtle}]',
    textStyle: 'caption',
    color: 'text.dimmed',
  },
})
