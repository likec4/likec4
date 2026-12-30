import type { ReactNode } from 'react'
import { Transition } from '@mantine/core'

/** As long as a dock takes to slide out (see `SideDock` and `ShellGrid`) */
const SLIDE_OUT = 260

/**
 * What a dock shows. It stays while the dock slides out, or what leaves is a blank box;
 * then it is hidden as an `Activity`: it keeps its state, and its effects stop until the dock opens again.
 * The transitions are the dock's own (its styles): this one only says how long the content stays.
 */
export function DockContent({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <Transition mounted={open} keepMounted duration={SLIDE_OUT}>
      {() => <>{children}</>}
    </Transition>
  )
}
