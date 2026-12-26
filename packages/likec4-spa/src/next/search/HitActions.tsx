import type { KeyboardEvent, Ref } from 'react'
import type { Action } from './useHitActions'
import { styled } from '@likec4/styles/jsx'
import { RecipeButton } from '../ui/buttons'

const KEY_SHORTCUTS: Record<Action['keys'], string> = {
  '↵': 'Enter',
  '⌘↵': 'Meta+Enter',
  '⌥↵': 'Alt+Enter',
}

/**
 * The actions of the active row, in the preview: → from the search field comes here, ← and ↑ ↓ go back
 */
export function HitActions({ ref, actions, onLeave, onMove }: {
  ref: Ref<HTMLDivElement>
  actions: ReadonlyArray<Action>
  /** Moves the focus back to the search field */
  onLeave: () => void
  /** Moves the active row */
  onMove: (delta: 1 | -1) => void
}) {
  if (actions.length === 0) {
    return null
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button')]
    const at = buttons.findIndex(b => b === document.activeElement)
    switch (e.key) {
      case 'ArrowRight': {
        e.preventDefault()
        buttons[Math.min(at + 1, buttons.length - 1)]?.focus()
        break
      }
      case 'ArrowLeft': {
        e.preventDefault()
        if (at <= 0) {
          onLeave()
        } else {
          buttons[at - 1]?.focus()
        }
        break
      }
      // back to the list
      case 'ArrowUp':
      case 'ArrowDown': {
        e.preventDefault()
        onLeave()
        onMove(e.key === 'ArrowDown' ? 1 : -1)
        break
      }
    }
  }

  return (
    <ActionRow ref={ref} role="toolbar" aria-label="Actions" onKeyDown={onKeyDown}>
      {actions.map((action, i) => (
        <RecipeButton
          key={action.label}
          type="button"
          variant={i === 0 ? 'accent' : 'outline'}
          size="md"
          tabIndex={-1}
          // the keys are in the footer and in the tooltip
          title={`${action.label} (${action.keys})`}
          aria-keyshortcuts={KEY_SHORTCUTS[action.keys]}
          onClick={() => action.run()}
        >
          {action.label}
        </RecipeButton>
      ))}
    </ActionRow>
  )
}

const ActionRow = styled('div', {
  base: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '1.5',
    marginTop: '4',
    marginBottom: '5',
  },
})
