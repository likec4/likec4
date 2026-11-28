import type { SystemStyleObject } from '@pandacss/types'

/**
 * Maps named recipe parts onto CSS selectors.
 * Kept locally because Panda v2 removed `defineParts` from `@pandacss/dev`.
 */
export function defineParts<T extends Record<string, { selector: string }>>(parts: T) {
  return (config: Partial<Record<keyof T, SystemStyleObject>>): SystemStyleObject =>
    Object.fromEntries(
      Object.entries(config).flatMap(([key, value]) => {
        if (value === undefined) {
          return []
        }
        const part = parts[key]
        if (!part) {
          return []
        }
        return [[part.selector, value]]
      }),
    )
}
