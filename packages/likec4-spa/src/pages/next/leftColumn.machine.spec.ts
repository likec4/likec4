import { describe, expect, it } from 'vitest'
import { createActor } from 'xstate'
import {
  leftColumnMachine,
  selectIsWalkthrough,
  selectLeftColumnMode,
  selectLeftColumnOpen,
  selectLeftColumnPreferredOpen,
} from './leftColumn.machine'

function createLeftColumn(open: boolean) {
  const actor = createActor(leftColumnMachine, { input: { open } }).start()
  return {
    actor,
    open: () => selectLeftColumnOpen(actor.getSnapshot()),
    mode: () => selectLeftColumnMode(actor.getSnapshot()),
  }
}

describe('leftColumnMachine', () => {
  it('shows the views, open as it was given', () => {
    const { actor, open, mode } = createLeftColumn(true)
    expect(mode()).toBe('views')
    expect(open()).toBe(true)
    expect(selectIsWalkthrough(actor.getSnapshot())).toBe(false)
  })

  it('opens and closes on toggle', () => {
    const { actor, open } = createLeftColumn(false)
    actor.send({ type: 'toggle' })
    expect(open()).toBe(true)
    actor.send({ type: 'toggle' })
    expect(open()).toBe(false)
  })

  it('opens a closed dock for a walkthrough, and closes it again when the walkthrough ends', () => {
    const { actor, open, mode } = createLeftColumn(false)

    actor.send({ type: 'walkthrough.changed', active: true })
    expect(mode()).toBe('outline')
    expect(open()).toBe(true)

    actor.send({ type: 'walkthrough.changed', active: false })
    expect(mode()).toBe('views')
    expect(open()).toBe(false)
  })

  it('leaves an open dock open', () => {
    const { actor, open } = createLeftColumn(true)

    actor.send({ type: 'walkthrough.changed', active: true })
    actor.send({ type: 'walkthrough.changed', active: false })

    expect(open()).toBe(true)
  })

  it('puts the dock back as it was before the walkthrough, even if the user toggled it meanwhile', () => {
    const { actor, open } = createLeftColumn(true)
    actor.send({ type: 'walkthrough.changed', active: true })
    // the user closes the dock during the walkthrough
    actor.send({ type: 'toggle' })
    expect(open()).toBe(false)

    actor.send({ type: 'walkthrough.changed', active: false })

    expect(open()).toBe(true)
  })

  it('prefers the dock as the user keeps it, leaving out what a walkthrough did', () => {
    const { actor } = createLeftColumn(false)
    actor.send({ type: 'walkthrough.changed', active: true })

    expect(selectLeftColumnOpen(actor.getSnapshot())).toBe(true)
    expect(selectLeftColumnPreferredOpen(actor.getSnapshot())).toBe(false)
  })

  it('switches between the steps and the views while the walkthrough goes on', () => {
    const { actor, mode } = createLeftColumn(true)
    actor.send({ type: 'walkthrough.changed', active: true })

    actor.send({ type: 'show.views' })
    expect(mode()).toBe('views')
    expect(selectIsWalkthrough(actor.getSnapshot())).toBe(true)

    actor.send({ type: 'show.outline' })
    expect(mode()).toBe('outline')

    actor.send({ type: 'show.views' })
    actor.send({ type: 'walkthrough.changed', active: false })
    expect(selectIsWalkthrough(actor.getSnapshot())).toBe(false)

    // the next walkthrough starts with its steps again
    actor.send({ type: 'walkthrough.changed', active: true })
    expect(mode()).toBe('outline')
  })

  it('ignores a repeated signal', () => {
    const { actor, open, mode } = createLeftColumn(false)
    actor.send({ type: 'walkthrough.changed', active: true })
    actor.send({ type: 'show.views' })

    actor.send({ type: 'walkthrough.changed', active: true })

    expect(mode()).toBe('views')
    expect(open()).toBe(true)
  })
})
