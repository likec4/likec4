import { defineSlotRecipe } from '@pandacss/dev'

export const navigationPanel = defineSlotRecipe({
  className: 'likec4-navigation-panel',
  jsx: ['NavigationPanel', /NavigationPanel/],
  slots: ['root', 'body', 'logo', 'label', 'breadcrumb', 'dropdown'],
  description: 'LikeC4 Navigation panel',
  base: {
    root: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'flex-start',
      pointerEvents: 'none',
      position: 'absolute',
      zIndex: 'panel',
      margin: '0',
      width: '100%',
      gap: 'xxs',
      height: 'auto',
      maxHeight: [
        'calc(100vh)',
        'calc(100cqh)',
      ],
      maxWidth: [
        'calc(100vw)',
        'calc(100cqw)',
      ],
      '@/sm': {
        margin: 'xs',
        gap: 'xs',
        width: 'max-content',
        maxWidth: [
          'calc(100vw - 2 * {spacing.xs})',
          'calc(100cqw - 2 * {spacing.xs})',
        ],
        maxHeight: [
          'calc(100vh - 2 * {spacing.xs})',
          'calc(100cqh - 2 * {spacing.xs})',
        ],
      },
      '@/md': {
        margin: 'sm',
        width: 'max-content',
        maxWidth: [
          'calc(100vw - 2 * {spacing.md})',
          'calc(100cqw - 2 * {spacing.md})',
        ],
        maxHeight: [
          'calc(100vh - 2 * {spacing.md})',
          'calc(100cqh - 2 * {spacing.md})',
        ],
      },
      _print: {
        display: 'none',
      },
    },
    body: {
      display: 'flex',
      flexDirection: 'row',
      alignItems: 'center',
      layerStyle: 'surface.panel',
      padding: '1',
      // narrow screens: the bar spans the full width, flat and without a shadow
      borderRadius: '0',
      boxShadow: 'none',
      '@/sm': {
        paddingInline: '2',
        borderRadius: 'panel',
        boxShadow: 'panel',
        width: 'auto',
      },
      _reduceGraphicsOnPan: {
        boxShadow: 'none',
      },
      position: 'relative',
      gap: 'xs',
      pointerEvents: 'all',
      width: '100%',
      minHeight: '40px',
      cursor: 'default',
    },
    logo: {
      display: 'flex',
      flexDirection: 'row',
      padding: '0.5',
      margin: '0',
      background: 'none',
      border: 'none',
      cursor: 'pointer',
      width: {
        base: '20px',
        '@/sm': '64px',
      },

      ['& > [data-logo-icon]']: {
        display: {
          base: 'block',
          '@/sm': 'none',
        },
      },
      ['& > [data-logo-full]']: {
        display: {
          base: 'none',
          '@/sm': 'block',
        },
      },
    },
    label: {
      textStyle: 'control',
      fontWeight: 'medium',
      transition: 'fast',
      userSelect: 'none',
      color: 'control.text',
    },
    breadcrumb: {
      backgroundColor: 'transparent',
      cursor: 'pointer',
      border: '0',
      padding: '0',
      appearance: 'none',
      textAlign: 'start',
      textDecoration: 'none',
      touchAction: 'manipulation',
      webkitTapHighlightColor: 'transparent',
      fontSize: 'sm',
      fontWeight: 'medium',
      truncate: true,
      color: {
        base: 'control.text',
        _hover: 'control.text.hover',
      },
      '&[data-dimmed="true"]': {
        color: {
          base: 'text.dimmed',
          _hover: 'control.text',
        },
      },
    },
    dropdown: {
      display: 'flex',
      flexDirection: 'column',
      gap: 'xs',
      height: 'auto',
      width: 'auto',
      flex: '1',
      flexGrow: 0,
      overflow: 'hidden',
      layerStyle: 'surface.popover',
      zIndex: 'dropdown',
      padding: '2',
      pointerEvents: 'all',
    },
  },
  variants: {
    size: {
      md: {},
      lg: {
        body: {
          '@/sm': {
            gap: 'sm',
            minHeight: '48px',
            paddingInline: 'md',
            _hover: {
              boxShadow: 'xl',
            },
          },
        },
        label: {
          '@/sm': {
            fontSize: 'md',
          },
        },
      },
    },
    panelPosition: {
      left: {
        root: {
          top: '0',
          left: '0',
        },
      },
      right: {
        root: {
          top: '0',
          right: '0',
        },
      },
    },
  },
  defaultVariants: {
    size: 'md',
    panelPosition: 'left',
  },
  staticCss: ['*'],
})
