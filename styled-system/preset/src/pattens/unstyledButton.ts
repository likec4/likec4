import { definePattern } from '@pandacss/dev'
import { layerStyles } from '../layer-styles'
import { textStyles } from '../text-styles'

/**
 * Dotted names of the styles in a nested definition: `{ button: { default: { value } } }` gives `button.default`.
 * A `DEFAULT` key names its parent, as in Panda.
 */
function styleNames(styles: object, prefix = ''): string[] {
  return Object.entries(styles).flatMap(([key, entry]): string[] => {
    const name = key === 'DEFAULT' ? prefix.slice(0, -1) : prefix + key
    if (typeof entry !== 'object' || entry === null) {
      return []
    }
    return 'value' in entry ? [name] : styleNames(entry, name + '.')
  })
}

/**
 * Resets the browser look of a `<button>`: border, padding, margin, native appearance and focus taps.
 * Used by the `button` recipe. The `unstyledButton` pattern repeats it inline: Panda copies
 * a pattern's `transform` into the runtime as source text, so it cannot refer to anything outside.
 */
export const buttonReset = {
  appearance: 'none',
  margin: '0',
  padding: '0',
  border: 'none',
  textAlign: 'inherit',
  textDecoration: 'none',
  cursor: 'pointer',
  touchAction: 'manipulation',
  WebkitTapHighlightColor: 'transparent',
} as const

/**
 * Button without the browser look, like Mantine `UnstyledButton`.
 * Give it a layer style for the surface: `<UnstyledButton layerStyle="button.default">`.
 *
 * Background, color and font are reset only when no style sets them:
 * atomic styles win over layer and text styles, so a reset would hide their fills.
 */
export const unstyledButton = definePattern({
  description: 'Button without the browser look: no border, padding, background or native appearance. ' +
    'Add a layer style (`button.default`) for the surface',
  // The styles the reset checks for are pattern properties: the JSX component passes only those to `transform`
  properties: {
    layerStyle: { type: 'enum', value: styleNames(layerStyles) },
    textStyle: { type: 'enum', value: styleNames(textStyles) },
    bg: { type: 'property', value: 'background' },
    background: { type: 'property', value: 'background' },
    backgroundColor: { type: 'property', value: 'backgroundColor' },
    color: { type: 'property', value: 'color' },
    fontFamily: { type: 'property', value: 'fontFamily' },
    fontSize: { type: 'property', value: 'fontSize' },
    fontWeight: { type: 'property', value: 'fontWeight' },
    lineHeight: { type: 'property', value: 'lineHeight' },
  },
  // Self-contained: Panda copies this function into the runtime as source text
  transform(props) {
    const has = (...keys: string[]) => keys.some(key => props[key] !== undefined && props[key] !== null)
    return {
      // Same as `buttonReset`
      appearance: 'none',
      margin: '0',
      padding: '0',
      border: 'none',
      textAlign: 'inherit',
      textDecoration: 'none',
      cursor: 'pointer',
      touchAction: 'manipulation',
      WebkitTapHighlightColor: 'transparent',
      ...(!has('layerStyle', 'bg', 'background', 'backgroundColor') && { backgroundColor: 'transparent' }),
      ...(!has('layerStyle', 'textStyle', 'color') && { color: 'inherit' }),
      ...(!has('textStyle', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight') && {
        fontFamily: 'inherit',
        fontSize: 'inherit',
        fontWeight: 'inherit',
        lineHeight: 'inherit',
        letterSpacing: 'inherit',
      }),
      ...props,
    }
  },
  jsxElement: 'button',
  jsxName: 'UnstyledButton',
  jsx: ['UnstyledButton', /Button\w/],
})
