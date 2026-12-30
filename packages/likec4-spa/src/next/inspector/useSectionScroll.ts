import { useReducedMotion } from 'motion/react'
import { type RefObject, useEffect, useEffectEvent, useRef, useState } from 'react'
import { currentSection } from './current-section'

/** What the user does to scroll by themselves: the section picked by its tab gives way to the one that is read */
const OWN_SCROLL = ['wheel', 'touchmove', 'pointerdown', 'keydown'] as const

/**
 * The sections of the expanded inspector, from the tabs in its head: which one is read, and how to scroll to one.
 * The first section is the start of the page; the others are found by `data-section` (see `TitledSection`).
 *
 * @param tabs the tabs: in the head of the inspector, which stays in sight
 * @param ids the sections, in the order of the page
 */
export function useSectionScroll<Id extends string>(tabs: RefObject<HTMLElement | null>, ids: ReadonlyArray<Id>) {
  const [current, setCurrent] = useState<Id | null>(ids[0] ?? null)
  // picked by its tab: it stays the current one, also where the page is too short to bring it up to the head
  const picked = useRef(false)
  const reducedMotion = useReducedMotion() ?? false

  const onScroll = useEffectEvent((page: InspectorPage) => {
    if (picked.current) {
      return
    }
    const { scroller } = page
    const sections = ids.flatMap((id, i) => {
      const top = i === 0 ? -scroller.scrollTop : offsetOf(page, id)
      return top === null ? [] : [{ id, top }]
    })
    setCurrent(currentSection(sections, {
      top: scroller.scrollTop,
      max: scroller.scrollHeight - scroller.clientHeight,
    }))
  })

  useEffect(() => {
    const page = pageOf(tabs.current)
    if (!page) {
      return
    }
    const { scroller } = page
    const abort = new AbortController()
    const options = { passive: true, signal: abort.signal }
    scroller.addEventListener('scroll', () => onScroll(page), options)
    for (const event of OWN_SCROLL) {
      scroller.addEventListener(event, () => {
        picked.current = false
      }, options)
    }
    return () => abort.abort()
  }, [tabs])

  const scrollTo = (id: Id) => {
    const page = pageOf(tabs.current)
    if (!page) {
      return
    }
    const { scroller } = page
    const offset = id === ids[0] ? -scroller.scrollTop : offsetOf(page, id)
    if (offset === null) {
      return
    }
    picked.current = true
    setCurrent(id)
    scroller.scrollBy({ top: offset, behavior: reducedMotion ? 'instant' : 'smooth' })
  }

  return { current, scrollTo }
}

/** What scrolls, and the head that stays over it */
type InspectorPage = { scroller: HTMLElement; head: HTMLElement }

function pageOf(tabs: HTMLElement | null): InspectorPage | null {
  // the body of the inspector scrolls, around its content (see `InspectorBody`)
  const scroller = tabs?.closest('[data-inspector-content]')?.parentElement
  const head = tabs?.closest('header')
  return scroller && head ? { scroller, head } : null
}

/** How far the section is from the lower edge of the head: its line above goes under the line of the head */
function offsetOf({ scroller, head }: InspectorPage, id: string): number | null {
  const section = scroller.querySelector(`[data-section="${id}"]`)
  if (!section) {
    return null
  }
  return section.getBoundingClientRect().top - head.getBoundingClientRect().bottom + 1
}
