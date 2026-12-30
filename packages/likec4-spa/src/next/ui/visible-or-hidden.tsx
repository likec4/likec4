import { type PropsWithChildren, Activity } from 'react'

/**
 * Helper component to conditionally show or hide content based on a boolean value.
 * Uses React's Activity component to control visibility.
 */
export function Hidden({ when, children }: PropsWithChildren<{ when: boolean }>) {
  return <Activity mode={when ? 'hidden' : 'visible'}>{children}</Activity>
}

/**
 * Helper component to conditionally show or hide content based on a boolean value.
 * Uses React's Activity component to control visibility.
 */
export function Visible({ when, children }: PropsWithChildren<{ when: boolean }>) {
  return <Activity mode={when ? 'visible' : 'hidden'}>{children}</Activity>
}
