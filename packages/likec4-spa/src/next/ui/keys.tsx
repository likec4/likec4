import { styled } from '@likec4/styles/jsx'
import {
  IconArrowDown,
  IconArrowRight,
  IconArrowUp,
  IconCommand,
  IconCornerDownLeft,
  IconOption,
} from '@tabler/icons-react'

/** The keys that have a sign on them, not a word: the sign is drawn, and the key is named for a screen reader */
const SIGNS = {
  up: { Icon: IconArrowUp, label: 'Up' },
  down: { Icon: IconArrowDown, label: 'Down' },
  right: { Icon: IconArrowRight, label: 'Right' },
  enter: { Icon: IconCornerDownLeft, label: 'Enter' },
  command: { Icon: IconCommand, label: 'Command' },
  option: { Icon: IconOption, label: 'Option' },
}

export type KeySign = keyof typeof SIGNS

/**
 * A key of the keyboard, as a hint beside what it does: a small cap, 18px tall.
 * A key with a sign (an arrow, Enter, a modifier) shows it as an icon: the arrows of a font differ from one system
 * to another and are too thin at this size. Another key shows what is written on it (`Tab`, `Esc`, `K`).
 * Keys pressed together stand side by side, each its own cap.
 * Where the hint only repeats what is said beside it (in a row that is an option), hide it with `aria-hidden`
 */
export function Key({ sign, children, 'aria-hidden': hidden }: {
  sign?: KeySign
  /** What is written on the key, when it has no sign */
  children?: string
  'aria-hidden'?: boolean
}) {
  if (!sign) {
    return <Cap written aria-hidden={hidden}>{children}</Cap>
  }
  const { Icon, label } = SIGNS[sign]
  return (
    <Cap aria-hidden={hidden}>
      <Icon size={12} stroke={2} aria-hidden="true" />
      <styled.span srOnly>{label}</styled.span>
    </Cap>
  )
}

const Cap = styled('kbd', {
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 'none',
    height: '[18px]',
    minWidth: '[18px]',
    paddingInline: '[2px]',
    border: 'subtle',
    borderRadius: 'xs',
    backgroundColor: 'surface.sunken',
    // a word on a key is a caption, in the font of the shell: not the monospace of a `kbd`
    textStyle: 'caption',
    fontWeight: 'medium',
    lineHeight: '1',
    color: 'control.text',
  },
  variants: {
    written: {
      true: {
        paddingInline: '[5px]',
      },
    },
  },
})
