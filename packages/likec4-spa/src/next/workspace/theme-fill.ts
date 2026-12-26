import type { ThemeColor } from '@likec4/core/types'
import { defaultTheme } from '@likec4/core/styles'

/**
 * Fill of a theme color, as the projects map paints the project
 */
export function themeFill(color: ThemeColor): string {
  const colors: Record<string, { elements: { fill: string } }> = defaultTheme.colors
  return colors[color]?.elements.fill ?? 'var(--colors-text-dimmed)'
}
