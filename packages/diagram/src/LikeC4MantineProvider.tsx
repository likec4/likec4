import type { Token, Tokens } from '@likec4/styles/types'
import {
  mantineCard,
  mantineCode,
  mantineCombobox,
  mantineInput,
  mantineMenu,
  mantinePopover,
  mantineSegmentedControl,
  mantineTable,
  mantineTitle,
  mantineTooltip,
} from '@likec4/styles/recipes'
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

/**
 * Mantine Input variant as a variant of the `mantineInput` recipe; custom variants fall back to `default`.
 */
function inputVariant(variant: string | undefined): 'default' | 'filled' | 'unstyled' {
  switch (variant) {
    case 'filled':
    case 'unstyled':
      return variant
    default:
      return 'default'
  }
}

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
      classNames: mantineCard(),
    }),
    Paper: Paper.extend({
      defaultProps: {
        radius: 'md',
      },
      classNames: mantineCard(),
    }),
    Title: Title.extend({
      classNames: (_theme, props) => mantineTitle({ order: `${props.order ?? 1}` }),
    }),
    // Modal: Modal.extend({
    //   classNames: {
    //     body: css({
    //       layerStyle: 'likec4',
    //     }),
    //   },
    // }),
    Input: Input.extend({
      classNames: (_theme, props) => mantineInput({ variant: inputVariant(props.variant) }),
    }),
    Code: Code.extend({
      classNames: mantineCode(),
    }),
    Table: Table.extend({
      classNames: mantineTable(),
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
      classNames: mantineTooltip(),
    }),
    SegmentedControl: SegmentedControl.extend({
      classNames: (_theme, props) =>
        mantineSegmentedControl({
          size: props.size === 'xs' ? 'xs' : undefined,
        }),
      vars: (theme, props) => ({
        root: {
          // @ts-expect-error
          '--sc-font-size': theme.fontSizes[props.fz ?? props.size],
        },
      }),
    }),
    // Menu, HoverCard and Combobox are built on Popover, and get these defaults too
    Popover: Popover.extend({
      defaultProps: {
        withArrow: false,
        radius: 'sm',
        shadow: 'lg',
        // React Flow stops `mousedown` on the canvas: caught on the way down, it still closes the dropdown
        clickOutsideCapture: true,
      },
      classNames: mantinePopover(),
    }),
    Menu: Menu.extend({
      defaultProps: {
        radius: 'sm',
        shadow: 'lg',
      },
      classNames: mantineMenu(),
    }),
    Combobox: Combobox.extend({
      classNames: mantineCombobox(),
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

// Primary color (likec4): Mantine derives these from the palette and primaryShade,
// we point them to the accent tokens. `--mantine-primary-color-*` reference these.
const accentVariables = {
  '--mantine-color-likec4-filled': t('colors.accent.filled'),
  '--mantine-color-likec4-filled-hover': t('colors.accent.filled.hover'),
  '--mantine-color-likec4-light': t('colors.accent.light'),
  '--mantine-color-likec4-light-hover': t('colors.accent.light.hover'),
  '--mantine-color-likec4-light-color': t('colors.accent.light.text'),
  '--mantine-color-likec4-text': t('colors.accent.light.text'),
  '--mantine-color-likec4-outline': t('colors.accent.filled.border'),
  '--mantine-color-likec4-outline-hover': t('colors.accent.light'),
  '--mantine-primary-color-contrast': t('colors.accent.filled.text'),
}

/**
 * Maps Mantine CSS variables to the preset tokens, so Mantine components follow DESIGN.md.
 * Semantic tokens already switch between light and dark, so both schemes get the same values.
 *
 * When the caller brings its own `likec4` palette or `primaryShade`, the primary color is left to Mantine.
 */
const createResolver = (withAccent: boolean): CSSVariablesResolver => () => ({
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

    ...(withAccent ? accentVariables : {}),
  }),
})

const resolver = createResolver(true)
const resolverWithCustomPalette = createResolver(false)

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
      cssVariablesResolver={theme?.colors?.['likec4'] || theme?.primaryShade !== undefined
        ? resolverWithCustomPalette
        : resolver}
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
