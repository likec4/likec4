import type { Token, Tokens } from '@likec4/styles/types'
import { css } from '@likec4/styles/css'
import { token } from '@likec4/styles/tokens'
import {
  type CSSVariablesResolver,
  type DefaultMantineColor,
  type MantineColorsTuple,
  type MantineProviderProps,
  ActionBar,
  Card,
  Code,
  Combobox,
  createTheme,
  Input,
  MantineProvider,
  Menu,
  mergeThemeOverrides,
  Paper,
  Popover,
  SegmentedControl,
  Table,
  Title,
  Tooltip,
} from '@mantine/core'

import { type JSX, useMemo } from 'react'
import { map } from 'remeda'

function t(name: Token) {
  return token.var(name)
}

const tshirts = ['xs', 'sm', 'md', 'lg', 'xl'] as const
type TShirtSize = (typeof tshirts)[number]
type WithTShirtSize = {
  [K in keyof Tokens]: TShirtSize extends Tokens[K] ? K : never
}[keyof Tokens]

const sizes = (tokenCategory: WithTShirtSize) => {
  return Object.fromEntries(tshirts.map((size) => [
    size,
    t(`${tokenCategory}.${size}`),
  ]))
}

const shades = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const
type ColorsWithShades = 'likec4.accent'

const mapColor = (color: ColorsWithShades): MantineColorsTuple => {
  return map(shades, shade => t(`colors.${color}.${shade}`))
}

/**
 * Mantine's `dark` palette comes from the preset (`mantine.dark[N]`), which is darker than Mantine's default.
 * Inputs, default buttons and badges in dark mode follow the same ramp as our surfaces.
 */
const darkPalette: MantineColorsTuple = map(shades, shade => t(`colors.mantine.dark[${shade}]`))

const titles = [
  css({ textStyle: 'h1' }),
  css({ textStyle: 'h2' }),
  css({ textStyle: 'h3' }),
  css({ textStyle: 'h4' }),
  css({ textStyle: 'h5' }),
  css({ textStyle: 'h6' }),
] as const

/**
 * Mantine dropdowns (Popover, Menu, Combobox) as the `surface.popover` level:
 * our fill, hairline border, radius and shadow instead of Mantine's palette.
 */
const popoverDropdown = css({
  layerStyle: 'surface.popover',
  '--popover-border-color': token.var('colors.border.subtle'),
})

const likec4Theme = createTheme({
  primaryColor: 'likec4',
  cursorType: 'pointer',
  autoContrast: true,
  primaryShade: 6,
  colors: {
    likec4: mapColor('likec4.accent'),
    dark: darkPalette,
  },
  fontFamily: t('fonts.body'),
  fontFamilyMonospace: t('fonts.mono'),
  headings: {
    fontFamily: t('fonts.display'),
    fontWeight: t('fontWeights.bold'),
  },
  defaultRadius: 'sm',
  fontWeights: {
    regular: t('fontWeights.normal'),
    medium: t('fontWeights.medium'),
    semibold: t('fontWeights.semibold'),
    bold: t('fontWeights.bold'),
  },
  fontSizes: {
    ...sizes('fontSizes'),
    xxs: t('fontSizes.xxs'),
  },
  spacing: {
    ...sizes('spacing'),
    xxs: t('spacing.xxs'),
  },
  radius: sizes('radii'),
  shadows: sizes('shadows'),
  lineHeights: sizes('lineHeights'),
  components: {
    Card: Card.extend({
      defaultProps: {
        radius: 'md',
      },
      classNames: {
        root: css({
          bg: 'surface.default',
        }),
      },
    }),
    Paper: Paper.extend({
      defaultProps: {
        radius: 'md',
      },
      classNames: {
        root: css({
          bg: 'surface.default',
        }),
      },
    }),
    Title: Title.extend({
      classNames: (_theme, props) => ({
        root: titles[(props.order ?? 1) - 1],
      }),
    }),
    // Modal: Modal.extend({
    //   classNames: {
    //     body: css({
    //       layerStyle: 'likec4',
    //     }),
    //   },
    // }),
    // Mantine sets the input border on the wrapper from its own gray palette, bypassing the resolver.
    // Error state keeps Mantine's own --input-bd (mapped to status via --mantine-color-error).
    Input: Input.extend({
      classNames: {
        wrapper: css({
          '&[data-variant="default"]:not([data-error])': {
            '--input-bd': token.var('colors.border.field'),
          },
        }),
      },
    }),
    Code: Code.extend({
      classNames: {
        root: css({
          bg: 'surface.code',
        }),
      },
    }),
    /* table column headers: all-caps eyebrow treatment (11px, letter-spaced) */
    Table: Table.extend({
      classNames: {
        th: css({
          fontSize: 'xxs',
          fontWeight: 'bold',
          color: 'text.dimmed',
          textTransform: 'uppercase',
          letterSpacing: 'caps.sm',
        }),
      },
    }),
    Tooltip: Tooltip.extend({
      defaultProps: {
        color: 'dark',
        fz: 'xs',
        withArrow: false,
        openDelay: 600,
        closeDelay: 120,
        offset: 8,
      },
      classNames: {
        tooltip: css({
          shadow: {
            base: 'sm',
            _dark: 'lg',
          },
          _dark: {
            bg: 'surface.canvas',
            border: 'subtle',
          },
        }),
      },
    }),
    SegmentedControl: SegmentedControl.extend({
      vars: (theme, props) => ({
        root: {
          // @ts-expect-error
          '--sc-font-size': theme.fontSizes[props.fz ?? props.size],
        },
      }),
    }),
    Popover: Popover.extend({
      defaultProps: {
        withArrow: false,
        radius: 'sm',
        shadow: 'lg',
      },
      classNames: {
        dropdown: popoverDropdown,
      },
    }),
    Menu: Menu.extend({
      defaultProps: {
        radius: 'sm',
        shadow: 'lg',
      },
      classNames: {
        dropdown: popoverDropdown,
        item: css({
          '--menu-item-hover': token.var('colors.control.hover'),
        }),
        divider: css({
          borderColor: 'border.subtle',
        }),
      },
    }),
    Combobox: Combobox.extend({
      classNames: {
        dropdown: popoverDropdown,
        option: css({
          _hover: {
            backgroundColor: 'control.hover',
          },
          '&[data-combobox-selected]': {
            backgroundColor: 'control',
            color: 'text',
          },
        }),
      },
    }),
    ActionBar: ActionBar.extend({
      defaultProps: {
        radius: 'sm',
        shadow: 'lg',
      },
    }),
    // Select: Select.extend({
    //   classNames: select(),
    //   defaultProps: {
    //     checkIconPosition: 'right',
    //   },
    // }),
  },
})

// Our tokens are already semantic, so we just use
// on both themes
const semantic = (variables: Record<string, string>) => ({
  dark: variables,
  light: variables,
})

/**
 * Maps Mantine CSS variables to the preset tokens, so Mantine components follow DESIGN.md.
 * Semantic tokens already switch between light and dark, so both schemes get the same values.
 */
const resolver: CSSVariablesResolver = (_) => ({
  variables: {
    '--mantine-radius-default': t('radii.sm'),
  },
  ...semantic({
    '--mantine-color-text': t('colors.text'),
    '--mantine-color-body': t('colors.surface.default'),
    '--mantine-color-bright': t('colors.text.bright'),
    '--mantine-color-dimmed': t('colors.text.dimmed'),
    '--mantine-color-placeholder': t('colors.text.subtle'),
    '--mantine-color-anchor': t('colors.text.link'),
    '--mantine-color-error': t('colors.status.danger.light.text'),
    '--mantine-color-success': t('colors.status.success.light.text'),

    '--mantine-color-disabled': t('colors.surface.disabled'),
    '--mantine-color-disabled-color': t('colors.text.disabled'),
    '--mantine-color-disabled-border': t('colors.border.disabled'),

    // variant="default"
    '--mantine-color-default': t('colors.surface.default'),
    '--mantine-color-default-color': t('colors.text'),
    '--mantine-color-default-border': t('colors.border.default'),
    '--mantine-color-default-hover': t('colors.control.hover'),

    // Primary color (likec4): Mantine derives these from the palette and primaryShade,
    // we point them to the accent tokens. `--mantine-primary-color-*` reference these.
    '--mantine-color-likec4-filled': t('colors.accent.filled'),
    '--mantine-color-likec4-filled-hover': t('colors.accent.filled.hover'),
    '--mantine-color-likec4-light': t('colors.accent.light'),
    '--mantine-color-likec4-light-hover': t('colors.accent.light.hover'),
    '--mantine-color-likec4-light-color': t('colors.accent.light.text'),
    '--mantine-color-likec4-text': t('colors.accent.light.text'),
    '--mantine-color-likec4-outline': t('colors.accent.filled.border'),
    '--mantine-color-likec4-outline-hover': t('colors.accent.light'),
    '--mantine-primary-color-contrast': t('colors.accent.filled.text'),
  }),
})

type LikeC4MantineProviderProps = MantineProviderProps

/**
 * LikeC4 Mantine provider with custom theme and CSS variables resolver
 */
export function LikeC4MantineProvider({
  children,
  defaultColorScheme = 'auto',
  theme,
  ...props
}: LikeC4MantineProviderProps): JSX.Element {
  const mergedTheme = useMemo(
    () => theme ? mergeThemeOverrides(likec4Theme, theme) : likec4Theme,
    [theme],
  )
  return (
    <MantineProvider
      defaultColorScheme={defaultColorScheme}
      theme={mergedTheme}
      cssVariablesResolver={resolver}
      {...props}
    >
      {children}
    </MantineProvider>
  )
}

/**
 * This is a deprecated alias for LikeC4MantineProvider.
 * @deprecated Use LikeC4MantineProvider instead
 */
export const DefaultMantineProvider = LikeC4MantineProvider

type ExtendedCustomColors =
  | 'likec4'
  | DefaultMantineColor

type ExtendedSizes =
  | 'xxs'
  | 'xs'
  | 'sm'
  | 'md'
  | 'lg'
  | 'xl'

declare module '@mantine/core' {
  export interface MantineThemeSizesOverride {
    fontSizes: Record<ExtendedSizes, string>
    spacing: Record<ExtendedSizes, string>
  }
  export interface MantineThemeColorsOverride {
    colors: Record<ExtendedCustomColors, MantineColorsTuple>
  }
}
