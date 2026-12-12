import { describe, expect, it } from 'vitest'
import { createActor } from 'xstate'
import {
  type LeftColumnEmitted,
  leftColumnMachine,
  selectIsWalkthrough,
  selectLeftColumnMode,
} from './leftColumn.machine'

function createLeftColumn(dockOpen: boolean) {
  const actor = createActor(leftColumnMachine).start()
  const requests: LeftColumnEmitted[] = []
  actor.on('dockRequested', e => {
    requests.push(e)
    // the layout does what it is asked, and tells
    actor.send({ type: 'dock.changed', open: e.open })
  })
  actor.send({ type: 'dock.changed', open: dockOpen })
  return { actor, requests }
}

describe('leftColumnMachine', () => {
  it('shows the views', () => {
    const { actor, requests } = createLeftColumn(true)
    expect(selectLeftColumnMode(actor.getSnapshot())).toBe('views')
    expect(selectIsWalkthrough(actor.getSnapshot())).toBe(false)
    expect(requests).toEqual([])
  })

  it('opens a closed dock for a walkthrough, and closes it again when the walkthrough ends', () => {
    const { actor, requests } = createLeftColumn(false)

    actor.send({ type: 'walkthrough.changed', active: true })
    expect(selectLeftColumnMode(actor.getSnapshot())).toBe('outline')
    expect(requests).toEqual([{ type: 'dockRequested', open: true }])

    actor.send({ type: 'walkthrough.changed', active: false })
    expect(selectLeftColumnMode(actor.getSnapshot())).toBe('views')
    expect(requests).toEqual([
      { type: 'dockRequested', open: true },
      { type: 'dockRequested', open: false },
    ])
  })

  it('leaves an open dock alone', () => {
    const { actor, requests } = createLeftColumn(true)

    actor.send({ type: 'walkthrough.changed', active: true })
    actor.send({ type: 'walkthrough.changed', active: false })

    expect(requests).toEqual([])
  })

  it('puts the dock back as it was before the walkthrough, even if the user toggled it meanwhile', () => {
    const { actor, requests } = createLeftColumn(true)
    actor.send({ type: 'walkthrough.changed', active: true })
    // the user closes the dock during the walkthrough
    actor.send({ type: 'dock.changed', open: false })

    actor.send({ type: 'walkthrough.changed', active: false })

    expect(requests).toEqual([{ type: 'dockRequested', open: true }])
  })

  it('switches between the steps and the views while the walkthrough goes on', () => {
    const { actor } = createLeftColumn(true)
    actor.send({ type: 'walkthrough.changed', active: true })

    actor.send({ type: 'show.views' })
    expect(selectLeftColumnMode(actor.getSnapshot())).toBe('views')
    expect(selectIsWalkthrough(actor.getSnapshot())).toBe(true)

    actor.send({ type: 'show.outline' })
    expect(selectLeftColumnMode(actor.getSnapshot())).toBe('outline')

    actor.send({ type: 'show.views' })
    actor.send({ type: 'walkthrough.changed', active: false })
    expect(selectIsWalkthrough(actor.getSnapshot())).toBe(false)

    // the next walkthrough starts with its steps again
    actor.send({ type: 'walkthrough.changed', active: true })
    expect(selectLeftColumnMode(actor.getSnapshot())).toBe('outline')
  })

  it('ignores a repeated signal', () => {
    const { actor, requests } = createLeftColumn(false)
    actor.send({ type: 'walkthrough.changed', active: true })
    actor.send({ type: 'show.views' })

    actor.send({ type: 'walkthrough.changed', active: true })

    expect(selectLeftColumnMode(actor.getSnapshot())).toBe('views')
    expect(requests).toHaveLength(1)
  })
})
