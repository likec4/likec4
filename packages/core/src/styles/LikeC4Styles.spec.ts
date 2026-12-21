import type { LikeC4ProjectStylesConfig } from '../types'
import type { CustomColorDefinitions } from './types'
import { describe, it } from 'vitest'
import { ensureSizes } from '../types'
import { computeColorValues } from './compute-color-values'
import { LikeC4Styles } from './LikeC4Styles'

describe('LikeC4Styles', () => {
  describe('from', () => {
    it('should return DEFAULT when both stylesConfig and customColors are empty', ({ expect }) => {
      const result = LikeC4Styles.from(undefined, undefined)
      expect(result).toBe(LikeC4Styles.DEFAULT)
    })

    it('should return DEFAULT when stylesConfig is empty object', ({ expect }) => {
      const result = LikeC4Styles.from({}, undefined)
      expect(result).toBe(LikeC4Styles.DEFAULT)
    })

    it('should return DEFAULT when customColors is empty object', ({ expect }) => {
      const result = LikeC4Styles.from(undefined, {})
      expect(result).toBe(LikeC4Styles.DEFAULT)
    })

    it('should return DEFAULT when both are empty objects', ({ expect }) => {
      const result = LikeC4Styles.from({}, {})
      expect(result).toBe(LikeC4Styles.DEFAULT)
    })

    it('should create new instance when custom colors are provided', ({ expect }) => {
      const customColors: CustomColorDefinitions = {
        customBlue: computeColorValues('#0000FF'),
      }
      const result = LikeC4Styles.from(undefined, customColors)
      expect(result).not.toBe(LikeC4Styles.DEFAULT)
      expect(result).toBeInstanceOf(LikeC4Styles)
      expect(result.isThemeColor('customBlue')).toBe(true)
    })

    it('should create new instance when defaults are provided', ({ expect }) => {
      const stylesConfig: LikeC4ProjectStylesConfig = {
        defaults: {
          color: 'blue',
        },
      }
      const result = LikeC4Styles.from(stylesConfig)
      expect(result).not.toBe(LikeC4Styles.DEFAULT)
      expect(result.defaults.color).toBe('blue')
    })

    it('should create new instance when customCss is provided', ({ expect }) => {
      const stylesConfig: LikeC4ProjectStylesConfig = {
        customCss: {
          content: '.custom { color: red; }',
        },
      }
      const result = LikeC4Styles.from(stylesConfig)
      expect(result).not.toBe(LikeC4Styles.DEFAULT)
    })

    it('should expose the content of custom stylesheets', ({ expect }) => {
      const result = LikeC4Styles.from({
        customCss: {
          paths: ['x.css'],
          content: '.custom { color: red; }',
        },
      })
      expect(result.customCssContent).toBe('.custom { color: red; }')
      expect(LikeC4Styles.DEFAULT.customCssContent).toBe('')
    })

    it('should merge custom colors from both parameters', ({ expect }) => {
      const customColors: CustomColorDefinitions = {
        customColor1: computeColorValues('#111111'),
        customColor2: computeColorValues('#222222'),
      }
      const result = LikeC4Styles.from(undefined, customColors)
      expect(result).not.toBe(LikeC4Styles.DEFAULT)
      expect(result.isThemeColor('customColor1')).toBe(true)
      expect(result.isThemeColor('customColor2')).toBe(true)
    })

    it('should return DEFAULT when merged config equals default style', ({ expect }) => {
      const stylesConfig: LikeC4ProjectStylesConfig = {
        theme: {
          colors: {},
        },
        defaults: {},
      }
      const result = LikeC4Styles.from(stylesConfig)
      expect(result).toBe(LikeC4Styles.DEFAULT)
    })

    it('should not return DEFAULT when customCss has content even if config matches default', ({ expect }) => {
      const stylesConfig: LikeC4ProjectStylesConfig = {
        customCss: {
          content: '.test {}',
        },
      }
      const result = LikeC4Styles.from(stylesConfig)
      expect(result).not.toBe(LikeC4Styles.DEFAULT)
    })
  })

  describe('equals', () => {
    it('should return true when comparing same instance', ({ expect }) => {
      const styles = LikeC4Styles.DEFAULT
      expect(styles.equals(styles)).toBe(true)
    })

    it('should return true for two DEFAULT instances', ({ expect }) => {
      const styles1 = LikeC4Styles.DEFAULT
      const styles2 = LikeC4Styles.DEFAULT
      expect(styles1.equals(styles2)).toBe(true)
    })

    it('should return true for instances with identical custom colors', ({ expect }) => {
      const customColors: CustomColorDefinitions = {
        customRed: computeColorValues('#FF0000'),
      }
      const styles1 = LikeC4Styles.from(undefined, structuredClone(customColors))
      const styles2 = LikeC4Styles.from(undefined, structuredClone(customColors))
      expect(styles2).toBe(styles1)
    })

    it('should return false for instances with different custom colors', ({ expect }) => {
      const customColors1: CustomColorDefinitions = {
        customRed: computeColorValues('#FF0000'),
      }
      const customColors2: CustomColorDefinitions = {
        customGreen: computeColorValues('#00FF00'),
      }
      const styles1 = LikeC4Styles.from(undefined, customColors1)
      const styles2 = LikeC4Styles.from(undefined, customColors2)
      expect(styles1.equals(styles2)).toBe(false)
    })

    it('should return false for instances with different defaults', ({ expect }) => {
      const config1: LikeC4ProjectStylesConfig = {
        defaults: {
          color: 'blue',
        },
      }
      const config2: LikeC4ProjectStylesConfig = {
        defaults: {
          color: 'red',
        },
      }
      const styles1 = LikeC4Styles.from(config1, undefined)
      const styles2 = LikeC4Styles.from(config2, undefined)
      expect(styles1.equals(styles2)).toBe(false)
    })

    it('should return false when one has customCss and other does not', ({ expect }) => {
      const customColors: CustomColorDefinitions = {
        custom: computeColorValues('#FF0000'),
      }
      const config1: LikeC4ProjectStylesConfig = {
        customCss: {
          content: '.test {}',
        },
      }
      const styles1 = LikeC4Styles.from(config1, customColors)
      const styles2 = LikeC4Styles.from({}, customColors)
      expect(styles1.equals(styles2)).toBe(false)
    })

    it('should return true when both have identical customCss', ({ expect }) => {
      const customCss = {
        content: '.test { color: red; }',
      }
      const customColors: CustomColorDefinitions = {
        custom: computeColorValues('#FF0000'),
      }
      const config1: LikeC4ProjectStylesConfig = {
        customCss,
      }
      const config2: LikeC4ProjectStylesConfig = {
        customCss: { ...customCss },
      }
      const styles1 = LikeC4Styles.from(config1, customColors)
      const styles2 = LikeC4Styles.from(config2, customColors)
      expect(styles1.equals(styles2)).toBe(true)
    })

    it('should return false when customCss content differs', ({ expect }) => {
      const customColors: CustomColorDefinitions = {
        custom: computeColorValues('#FF0000'),
      }
      const config1: LikeC4ProjectStylesConfig = {
        customCss: {
          content: '.test1 {}',
        },
      }
      const config2: LikeC4ProjectStylesConfig = {
        customCss: {
          content: '.test2 {}',
        },
      }
      const styles1 = LikeC4Styles.from(config1, customColors)
      const styles2 = LikeC4Styles.from(config2, customColors)
      expect(styles1.equals(styles2)).toBe(false)
    })

    it('should return false when comparing DEFAULT with custom instance', ({ expect }) => {
      const customColors: CustomColorDefinitions = {
        custom: computeColorValues('#FF0000'),
      }
      const styles1 = LikeC4Styles.DEFAULT
      const styles2 = LikeC4Styles.from(undefined, customColors)
      expect(styles1.equals(styles2)).toBe(false)
    })

    it('should handle missing customCss as equal', ({ expect }) => {
      const customColors: CustomColorDefinitions = {
        custom: computeColorValues('#FF0000'),
      }
      const config1: LikeC4ProjectStylesConfig = {}
      const config2: LikeC4ProjectStylesConfig = {}
      const styles1 = LikeC4Styles.from(config1, customColors)
      const styles2 = LikeC4Styles.from(config2, customColors)
      expect(styles1.equals(styles2)).toBe(true)
    })
  })

  describe('ensureSizes', () => {
    const defaults = LikeC4Styles.DEFAULT.defaults

    it('should use default size for all sizes when style is empty', ({ expect }) => {
      expect(ensureSizes({}, defaults)).toEqual({
        size: 'md',
        textSize: 'md',
        padding: 'md',
        iconSize: 'md',
      })
    })

    it('should use built-in defaults when defaults are not passed', ({ expect }) => {
      expect(ensureSizes({})).toEqual(ensureSizes({}, defaults))
    })

    it('should derive textSize, padding and iconSize from style size', ({ expect }) => {
      expect(ensureSizes({ size: 'xl' }, defaults)).toEqual({
        size: 'xl',
        textSize: 'xl',
        padding: 'xl',
        iconSize: 'xl',
      })
    })

    it('should keep explicit style values', ({ expect }) => {
      expect(ensureSizes({ size: 'sm', textSize: 'lg', padding: 'xs', iconSize: 'xl' }, defaults)).toEqual({
        size: 'sm',
        textSize: 'lg',
        padding: 'xs',
        iconSize: 'xl',
      })
    })

    it('should preserve other style properties', ({ expect }) => {
      expect(ensureSizes({ size: 'sm', opacity: 50, border: 'dotted' }, defaults)).toEqual({
        size: 'sm',
        textSize: 'sm',
        padding: 'sm',
        iconSize: 'sm',
        opacity: 50,
        border: 'dotted',
      })
    })

    describe('with overridden defaults', () => {
      const styles = LikeC4Styles.from({
        defaults: {
          size: 'lg',
          padding: 'xs',
          text: 'xl',
        },
      })

      it('should use overridden defaults when style is empty', ({ expect }) => {
        expect(ensureSizes({}, styles.defaults)).toEqual({
          size: 'lg',
          textSize: 'xl',
          padding: 'xs',
          iconSize: 'lg',
        })
      })

      it('should prefer default padding and text over style size', ({ expect }) => {
        expect(ensureSizes({ size: 'sm' }, styles.defaults)).toEqual({
          size: 'sm',
          textSize: 'xl',
          padding: 'xs',
          iconSize: 'sm',
        })
      })

      it('should apply default padding and text when style size equals default size', ({ expect }) => {
        expect(ensureSizes({ size: 'lg' }, styles.defaults)).toEqual({
          size: 'lg',
          textSize: 'xl',
          padding: 'xs',
          iconSize: 'lg',
        })
      })

      it('should prefer explicit style values when style size equals default size', ({ expect }) => {
        expect(ensureSizes({ size: 'lg', textSize: 'sm', padding: 'md' }, styles.defaults)).toEqual({
          size: 'lg',
          textSize: 'sm',
          padding: 'md',
          iconSize: 'lg',
        })
      })

      it('should prefer explicit style values over defaults', ({ expect }) => {
        expect(ensureSizes({ textSize: 'xs', padding: 'lg' }, styles.defaults)).toEqual({
          size: 'lg',
          textSize: 'xs',
          padding: 'lg',
          iconSize: 'lg',
        })
      })

      it('should fall back to default size when only size is overridden', ({ expect }) => {
        const onlySize = LikeC4Styles.from({ defaults: { size: 'xs' } })
        expect(ensureSizes({}, onlySize.defaults)).toEqual({
          size: 'xs',
          textSize: 'xs',
          padding: 'xs',
          iconSize: 'xs',
        })
      })

      it('should apply only default padding when text is not overridden', ({ expect }) => {
        const onlyPadding = LikeC4Styles.from({ defaults: { padding: 'xl' } })
        expect(ensureSizes({}, onlyPadding.defaults)).toEqual({
          size: 'md',
          textSize: 'md',
          padding: 'xl',
          iconSize: 'md',
        })
      })
    })
  })

  describe('nodeSizes', () => {
    it('should resolve sizes with built-in defaults', ({ expect }) => {
      const styles = LikeC4Styles.DEFAULT
      const { sizes, values } = styles.nodeSizes({})
      expect(sizes).toEqual({
        size: 'md',
        textSize: 'md',
        padding: 'md',
        iconSize: 'md',
      })
      expect(values).toEqual({
        sizes: styles.theme.sizes.md,
        textSize: styles.fontSize('md'),
        padding: styles.padding('md'),
        iconSize: styles.iconSize('md'),
      })
    })

    it('should resolve sizes with overridden defaults', ({ expect }) => {
      const styles = LikeC4Styles.from({
        defaults: {
          size: 'lg',
          padding: 'xs',
          text: 'xl',
        },
      })
      const { sizes, values } = styles.nodeSizes({})
      expect(sizes).toEqual({
        size: 'lg',
        textSize: 'xl',
        padding: 'xs',
        iconSize: 'lg',
      })
      expect(values).toEqual({
        sizes: styles.theme.sizes.lg,
        textSize: styles.fontSize('xl'),
        padding: styles.padding('xs'),
        iconSize: styles.iconSize('lg'),
      })
    })

    it('should prefer explicit node style over overridden defaults', ({ expect }) => {
      const styles = LikeC4Styles.from({
        defaults: {
          size: 'lg',
          padding: 'xs',
          text: 'xl',
        },
      })
      expect(styles.nodeSizes({ size: 'sm' }).sizes).toEqual({
        size: 'sm',
        textSize: 'xl',
        padding: 'xs',
        iconSize: 'sm',
      })
      expect(styles.nodeSizes({ size: 'sm', textSize: 'md', padding: 'lg' }).sizes).toEqual({
        size: 'sm',
        textSize: 'md',
        padding: 'lg',
        iconSize: 'sm',
      })
      expect(styles.nodeSizes({ textSize: 'xs' }).sizes).toEqual({
        size: 'lg',
        textSize: 'xs',
        padding: 'xs',
        iconSize: 'lg',
      })
    })

    it('should apply overridden defaults when node size equals default size', ({ expect }) => {
      const styles = LikeC4Styles.from({
        defaults: {
          size: 'lg',
          padding: 'xs',
          text: 'xl',
        },
      })
      expect(styles.nodeSizes({ size: 'lg' }).sizes).toEqual({
        size: 'lg',
        textSize: 'xl',
        padding: 'xs',
        iconSize: 'lg',
      })
    })

    it('should not include other style properties in sizes', ({ expect }) => {
      const { sizes } = LikeC4Styles.DEFAULT.nodeSizes({ size: 'sm', opacity: 50, border: 'dotted' })
      expect(sizes).toEqual({
        size: 'sm',
        textSize: 'sm',
        padding: 'sm',
        iconSize: 'sm',
      })
    })
  })
})
