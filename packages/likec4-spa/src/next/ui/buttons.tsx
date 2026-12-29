import { type UnstyledButtonProps, styled, UnstyledButton } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { button, inlineButton } from '@likec4/styles/recipes'

/** A button of the `button` recipe */
export const RecipeButton = styled('button', button)

/** A name or a value in the text that acts, of the `inlineButton` recipe. With `as="a"`, a link */
export const InlineButton = styled('button', inlineButton)

/** Square icon button in the top bar */
export const IconButton = styled('button', {
  base: unstyledButton.raw({
    layerStyle: 'button.default',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 'none',
    width: 'control.xs',
    height: 'control.xs',
    borderRadius: 'sm',
    _active: {
      transform: 'translateY(1px)',
    },
  }),
})

//   return (
//     <UnstyledButton
//       type="button"
//       layerStyle="button.default"
//       display="inline-flex"
//       alignItems="center"
//       justifyContent="center"
//       flex="none"
//       width="[28px]"
//       height="[28px]"
//       borderRadius="sm"
//       {...props}
//     />
//   )
// }

/**
 * Button of the top bar with an icon and a label.
 * The font of `textStyle: control`, but not the style itself: its color would win over the layer style's
 * (the hover, pressed and disabled colors of `button.default`, the amber of `surface.warning`)
 */
export function TextButton(props: UnstyledButtonProps) {
  return (
    <UnstyledButton
      type="button"
      layerStyle="button.default"
      fontFamily="body"
      fontSize="sm"
      lineHeight="sm"
      fontWeight="medium"
      display="inline-flex"
      alignItems="center"
      flex="none"
      gap="1.5"
      height="[28px]"
      paddingInline="2"
      borderRadius="sm"
      {...props}
    />
  )
}
