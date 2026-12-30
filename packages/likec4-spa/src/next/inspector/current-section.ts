/** A section of the page: its id, and where it starts, from the lower edge of the head that stays in sight */
export type SectionOffset<Id extends string = string> = { id: Id; top: number }

/** A section is the current one a little before it reaches the head: its title is what is read then */
const AHEAD = 24

/**
 * The section that is read: the last one that has reached the head.
 * At the end of the page it is the last section, also where the page is too short to bring it up to the head
 *
 * @param sections in the order of the page; before the first of them it is the first
 */
export function currentSection<Id extends string>(
  sections: ReadonlyArray<SectionOffset<Id>>,
  scroll: { top: number; max: number },
): Id | null {
  // at the start of the page, and where it does not scroll at all
  if (scroll.top <= 0) {
    return sections[0]?.id ?? null
  }
  // a pixel of tolerance: with a zoomed page the position is a fraction, its end is not
  if (scroll.top >= scroll.max - 1) {
    return sections.at(-1)?.id ?? null
  }
  return (sections.findLast(s => s.top <= AHEAD) ?? sections[0])?.id ?? null
}
