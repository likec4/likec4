import { token } from '@likec4/styles/tokens'

/**
 * The LikeC4 mark: four squares of the accent ramp. The light one is step 3, not 2 as on the site:
 * step 2 glares on the dark bar (11.4:1, the others 5.2 and 3.2) and fades on a white one (1.5:1)
 */
export function LikeC4Mark() {
  return (
    // a step further from the title than the title from its chevron
    <svg width="16" height="16" viewBox="0 0 22 22" aria-hidden="true" style={{ flex: 'none', marginInlineEnd: 4 }}>
      <rect x="1" y="1" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.4')} />
      <rect x="12" y="1" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.6')} />
      <rect x="1" y="12" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.6')} />
      <rect x="12" y="12" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.3')} />
    </svg>
  )
}
