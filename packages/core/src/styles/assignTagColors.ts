import type { ColorLiteral, TagSpecification } from '../types'
import type { Tag } from '../types/scalar'
import { DefaultTagColors } from '@likec4/style-preset/defaults'
import { concat, entries, isTruthy, map, pipe, sort } from 'remeda'
import { compareNatural } from '../utils/compare-natural'
import { nonNullable } from '../utils/invariant'

/**
 * Colors are taken from the styles presets of the LikeC4 (Radix Colors)
 */
export { DefaultTagColors }

export function assignTagColors(tags: {
  [kind: string]: Partial<TagSpecification>
}): Record<Tag, TagSpecification> {
  const tagsWithColors = [] as { tag: Tag; spec: TagSpecification }[]
  const tagsWithoutColors = [] as Tag[]
  for (const [tag, spec] of entries(tags)) {
    if (isTruthy(spec.color)) {
      tagsWithColors.push({
        tag: tag as Tag,
        spec: {
          color: spec.color,
        },
      })
    } else {
      tagsWithoutColors.push(tag as Tag)
    }
  }
  const colored = pipe(
    tagsWithoutColors,
    sort(compareNatural),
    map((tag, idx) => {
      const color = nonNullable(DefaultTagColors[idx % DefaultTagColors.length] as ColorLiteral)
      return {
        tag,
        spec: {
          color,
        } as TagSpecification,
      }
    }),
    concat(tagsWithColors),
    sort((a, b) => compareNatural(a.tag, b.tag)),
  )
  const result = {} as Record<Tag, TagSpecification>
  for (const { tag, spec } of colored) {
    // defineProperty (not assignment) so a tag named `__proto__` becomes an own entry
    // instead of mutating the result's prototype; `constructor`/`toString` shadow as own entries too
    Object.defineProperty(result, tag, {
      value: spec,
      enumerable: true,
      writable: true,
      configurable: true,
    })
  }
  return result
}
