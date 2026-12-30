import { defineSlotRecipe } from '@pandacss/dev'

const treeNodeFocus = '[role=treeitem]:focus > .mantine-Tree-label &'

/**
 * Look of the search overlay of the diagram: translucent fullscreen dialog,
 * soft field, accent-highlighted result buttons.
 * Mirrors the styles in `packages/diagram/src/search`, so other screens (e.g. workspace search) look the same.
 */
export const searchOverlay = defineSlotRecipe({
  className: 'likec4-search-overlay',
  jsx: ['SearchOverlay', /^Search(Overlay|Panel)/],
  description: 'LikeC4 Search overlay',
  slots: [
    'dialog',
    'body',
    'header',
    'field',
    'tags',
    'columns',
    'column',
    'columnTitle',
    'list',
    'groupHead',
    'button',
    'buttonIcon',
    'buttonTitle',
    'buttonDescription',
    'buttonMeta',
    'buttonCount',
    'buttonChip',
    'currentMark',
    'badge',
    'hint',
    'footer',
  ],
  base: {
    dialog: {
      // Overlay animates --_opacity/--_blur only with the default motion preset, so fixed values here
      backgroundColor: {
        base: '[rgb(34 34 34 / 95%)]',
        _light: '[rgb(250 250 250 / 95%)]',
      },
      backdropFilter: 'auto',
      backdropBlur: '[10px]',
    },
    body: {
      width: '100%',
      height: '100%',
      maxHeight: '100vh',
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'stretch',
      gap: 'sm',
      paddingTop: '[20px]',
      paddingLeft: 'md',
      paddingRight: 'md',
      paddingBottom: 'sm',
      background: 'transparent',
    },
    header: {
      display: 'flex',
      flexDirection: 'column',
      gap: 'sm',
      paddingX: 'sm',
    },
    field: {
      display: 'flex',
      alignItems: 'center',
      gap: 'sm',
      height: '[54px]',
      paddingLeft: 'sm',
      paddingRight: 'xs',
      borderRadius: 'md',
      border: '[1px solid transparent]',
      background: {
        base: 'transparent',
        _focusWithin: 'control',
        _groupHover: 'control.hover',
      },
      '& > svg': {
        flexShrink: '0',
        color: 'text.dimmed',
      },
      '& input': {
        flex: '1',
        minWidth: '0',
        height: '100%',
        border: 'none',
        background: 'transparent',
        color: 'text.bright',
        fontFamily: 'body',
        fontSize: 'lg',
        outline: 'none',
        _placeholder: {
          color: 'text.dimmed',
        },
      },
    },
    tags: {
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: '1.5',
      paddingLeft: '[48px]',
      minHeight: '[28px]',
    },
    columns: {
      flex: '1',
      minHeight: '0',
      display: 'grid',
      gridTemplateColumns: {
        base: '1fr',
        md: '1fr 1fr',
      },
      gap: 'md',
    },
    column: {
      display: 'flex',
      flexDirection: 'column',
      minHeight: '0',
    },
    columnTitle: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 'xs',
      paddingX: 'md',
      paddingBottom: '1.5',
      fontSize: 'xs',
      fontWeight: 'bold',
      textTransform: 'uppercase',
      letterSpacing: '[0.04em]',
      color: 'text.dimmed',
      cursor: 'default',
    },
    list: {
      flex: '1',
      minHeight: '0',
      overflowY: 'auto',
      paddingX: 'md',
      paddingBottom: 'md',
    },
    groupHead: {
      minWidth: '0',
      display: 'flex',
      alignItems: 'center',
      gap: 'xs',
      paddingY: '1.5',
      fontSize: 'xs',
      fontWeight: 'semibold',
      color: 'text.dimmed',
      cursor: 'default',
      background: {
        _dark: '[rgb(34 34 34 / 95%)]',
        _light: '[rgb(250 250 250 / 95%)]',
      },
    },
    button: {
      display: 'flex',
      width: '100%',
      gap: '2',
      minHeight: '[60px]',
      padding: '[12px 8px 12px 14px]',
      rounded: 'sm',
      border: 'default',
      borderColor: {
        _dark: 'transparent',
        _light: 'border.default',
        _hover: {
          _dark: 'likec4.accent.7',
          _light: 'likec4.accent.6',
        },
        _focus: {
          // repeated so it wins over _hover
          _dark: 'likec4.accent.8',
          _light: 'likec4.accent.7',
        },
        [treeNodeFocus]: {
          // repeated so it wins over _hover
          _dark: 'likec4.accent.8',
          _light: 'likec4.accent.7',
        },
      },
      background: {
        base: 'surface.default',
        // hover is a light tint with regular text, focus is a solid accent with light text
        _hover: {
          _dark: 'likec4.accent.7',
          _light: 'likec4.accent.6',
        },
        _focus: {
          // repeated so it wins over _hover
          _dark: 'likec4.accent.8',
          _light: 'likec4.accent.7',
        },
        [treeNodeFocus]: {
          // repeated so it wins over _hover
          _dark: 'likec4.accent.8',
          _light: 'likec4.accent.7',
        },
      },
      color: 'inherit',
      fontFamily: 'body',
      textAlign: 'left',
      cursor: 'pointer',
      outline: 'none',
    },
    buttonIcon: {
      '--likec4-icon-size': '24px',
      flex: '0 0 var(--likec4-icon-size)',
      boxSize: 'var(--likec4-icon-size)',
      '--ti-size': 'var(--likec4-icon-size)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'flex-start',
      color: {
        base: 'text.dimmed',
        _groupHover: 'likec4.accent.0',
        _groupFocus: 'likec4.accent.0',
        [treeNodeFocus]: 'likec4.accent.0',
      },
      '& svg, & img': {
        width: '100%',
        height: 'auto',
        maxHeight: '100%',
        pointerEvents: 'none',
      },
      '& img': {
        objectFit: 'contain',
      },

      '&:not(.likec4-element-icon)': {
        '& .tabler-icon': {
          opacity: {
            _light: 0.4,
            _dark: 0.5,
            _groupHover: 0.8,
            _groupFocus: 0.8,
            [treeNodeFocus]: 0.8,
          },
        },
      },
      '&.likec4-shape-icon svg': {
        strokeWidth: 1.5,
      },
      '&.likec4-element-icon': {
        filter: {
          base: 'grayscale(90%) opacity(0.5)',
          _groupHover: 'grayscale(0%) opacity(1)',
          _groupFocus: 'grayscale(0%) opacity(1)',
          [treeNodeFocus]: 'grayscale(0%) opacity(1)',
        },
      },
      '&[data-icon-size="sm"]': {
        '--likec4-icon-size': '16px',
      },
      '&[data-icon-size="md"]': {
        '--likec4-icon-size': '18px',
      },
    },
    buttonTitle: {
      fontSize: 'lg',
      fontWeight: 'medium',
      lineHeight: 'snug',
      minWidth: '0',
      color: {
        base: 'text.default/90',
        _groupHover: 'likec4.accent.0',
        _groupFocus: 'likec4.accent.0',
        [treeNodeFocus]: 'likec4.accent.0',
      },
      ':where([data-disabled]) &': {
        opacity: 'disabled',
      },
    },
    buttonDescription: {
      marginTop: '1',
      fontSize: 'sm',
      lineHeight: 'sm',
      ':where([data-disabled]) &': {
        opacity: '[0.85]',
      },
      color: {
        base: 'text.dimmed',
        _groupHover: 'likec4.accent.2',
        _groupFocus: 'likec4.accent.1',
        [treeNodeFocus]: 'likec4.accent.1',
      },
    },
    buttonMeta: {
      flexShrink: '0',
      fontSize: 'xxs',
      fontWeight: 'medium',
      whiteSpace: 'nowrap',
      lineHeight: '[1.1]',
      color: {
        base: 'text.subtle',
        _groupHover: 'likec4.accent.1',
        _groupFocus: 'likec4.accent.1',
        [treeNodeFocus]: 'likec4.accent.1',
      },
    },
    // counters of a result ("3 views"): readable at rest, the light accent on the hovered / focused row
    buttonCount: {
      flex: 'none',
      textStyle: 'count',
      whiteSpace: 'nowrap',
      lineHeight: '[1.1]',
      color: {
        base: 'text.dimmed',
        // the lightest accent: `likec4.accent.1` is 4.34:1 on the light hovered row
        _groupHover: 'likec4.accent.0',
        _groupFocus: 'likec4.accent.0',
        [treeNodeFocus]: 'likec4.accent.0',
      },
    },
    // a chip on the gray `control` fill (element ID): the control label color at rest
    buttonChip: {
      display: 'block',
      flexShrink: '0',
      fontSize: 'xs',
      lineHeight: 'sm',
      fontWeight: 'medium',
      whiteSpace: 'nowrap',
      padding: '[1px 5px]',
      borderRadius: 'sm',
      backgroundColor: 'control',
      // on the hovered row the gray fill lightens the accent: the lightest accent keeps 4.5:1
      color: {
        base: 'control.text',
        _groupHover: 'likec4.accent.0',
        _groupFocus: 'likec4.accent.0',
        [treeNodeFocus]: 'likec4.accent.0',
      },
    },
    // "you are here" mark of the current item: the quiet light accent at rest,
    // dark with light text on the hovered / focused row (a solid accent)
    currentMark: {
      flexShrink: '0',
      textStyle: 'count',
      paddingInline: '1.5',
      borderRadius: 'sm',
      color: {
        base: 'accent.light.text',
        _groupHover: 'likec4.accent.0',
        _groupFocus: 'likec4.accent.0',
      },
      backgroundColor: {
        base: 'accent.light',
        _groupHover: 'likec4.accent.9',
        _groupFocus: 'likec4.accent.9',
      },
    },
    badge: {
      display: 'block',
      flexShrink: '0',
      fontSize: 'xxs',
      lineHeight: 'sm',
      fontWeight: 'medium',
      whiteSpace: 'nowrap',
      padding: '[1px 5px]',
      borderRadius: 'sm',
      color: {
        base: 'text.default/70',
        _groupHover: 'likec4.accent.1',
        _groupFocus: 'likec4.accent.1',
        [treeNodeFocus]: 'likec4.accent.1',
      },
      background: {
        _light: 'surface.code/20',
        _dark: 'surface.code/30',
      },
    },
    hint: {
      paddingX: 'md',
      paddingY: 'lg',
      fontSize: 'sm',
      color: 'text.dimmed',
      cursor: 'default',
    },
    footer: {
      flexShrink: '0',
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 'md',
      minHeight: '[40px]',
      paddingX: 'sm',
      fontSize: 'xs',
      color: 'text.dimmed',
      cursor: 'default',
    },
  },
  variants: {
    size: {
      md: {},
      // for popovers and hover cards
      sm: {
        button: {
          minHeight: '[40px]',
          padding: '[7px 8px 7px 10px]',
          gap: '1.5',
        },
        buttonIcon: {
          '--likec4-icon-size': '16px',
        },
        buttonTitle: {
          fontSize: 'sm',
        },
        buttonDescription: {
          marginTop: '0',
          fontSize: 'xs',
        },
        buttonMeta: {
          fontSize: 'xxs',
        },
      },
    },
  },
  defaultVariants: {
    size: 'md',
  },
  staticCss: ['*'],
})
