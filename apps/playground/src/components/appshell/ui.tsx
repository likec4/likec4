import type { SystemStyleObject } from '@likec4/styles/types'
import { styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { token } from '@likec4/styles/tokens'

/**
 * Controls of the top bar, as in the docking shell of the app (`likec4-spa/src/pages/next/ui.tsx`)
 */
const iconButton: SystemStyleObject = unstyledButton.raw({
  layerStyle: 'button.default',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flex: 'none',
  width: '[28px]',
  height: '[28px]',
  borderRadius: 'sm',
})

const textButton: SystemStyleObject = unstyledButton.raw({
  layerStyle: 'button.default',
  textStyle: 'control',
  fontWeight: 'medium',
  display: 'inline-flex',
  alignItems: 'center',
  flex: 'none',
  gap: '1.5',
  height: '[28px]',
  paddingInline: '2',
  borderRadius: 'sm',
  textDecoration: 'none',
  whiteSpace: 'nowrap',
})

/** Square icon button */
export const IconButton = styled('button', { base: iconButton })

/** Button with an icon and a label */
export const TextButton = styled('button', { base: textButton })

/** Link that looks like a {@link TextButton} */
export const TextLink = styled('a', { base: textButton })

/**
 * The LikeC4 mark: four squares of the accent ramp, as in the top bar of the app
 */
export function LikeC4Mark() {
  return (
    <svg width="16" height="16" viewBox="0 0 22 22" aria-hidden="true" style={{ flex: 'none' }}>
      <rect x="1" y="1" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.4')} />
      <rect x="12" y="1" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.6')} />
      <rect x="1" y="12" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.6')} />
      <rect x="12" y="12" width="9" height="9" rx="2" fill={token.var('colors.likec4.accent.3')} />
    </svg>
  )
}
