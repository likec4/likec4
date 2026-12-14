import { defineLayerStyles } from '@pandacss/dev'

export const layerStyles = /* @__PURE__ */ defineLayerStyles({
  surface: {
    sunken: {
      description: 'LikeC4 sunken surface layer',
      value: {
        backgroundColor: 'surface.sunken',
        border: '1px solid {colors.surface.sunken.border}',
        _hover: {
          backgroundColor: 'surface.sunken.hover',
        },
      },
    },

    field: {
      description: 'LikeC4 field layer',
      value: {
        color: 'text.default',
        backgroundColor: 'surface.field',
        _hover: {
          backgroundColor: 'surface.field.hover',
        },
      },
    },

    warning: {
      description: 'LikeC4 warning surface layer',
      value: {
        color: {
          base: 'likec4.panel.action.warning',
          _hover: 'likec4.panel.action.warning.hover',
        },
        borderRadius: 'sm',
        backgroundColor: 'likec4.panel.action.warning.bg',
        _hover: {
          backgroundColor: 'likec4.panel.action.warning.bg.hover',
        },
      },
    },
  },

  ['dimmed-group-icon']: {
    description: 'Icon inside groups, dimmed when group is inactive (ViewIcon)',
    value: {
      opacity: {
        base: '0.4',
        _dark: '0.5',
        _groupHover: '0.8',
        _groupActive: '0.8',
        _groupFocus: '0.8',
        _groupFocusWithin: '0.8',
      },
    },
  },

  likec4: {
    tag: {
      description: 'LikeC4 tag layer',
      value: {
        color: 'likec4.tag.text',
        backgroundColor: 'likec4.tag.bg',
        _hover: {
          backgroundColor: 'likec4.tag.bg.hover',
        },
        border: 'none',
        borderRadius: 3,
      },
    },
    panel: {
      DEFAULT: {
        description: 'LikeC4 panel layer',
        value: {
          padding: '1',
          borderRadius: '0',
          backgroundColor: 'likec4.panel.bg',
          border: '1px solid {colors.likec4.panel.border}',
          '@/sm': {
            boxShadow: 'lg',
            borderRadius: 'md',
            paddingInline: '2',
          },
          _reduceGraphicsOnPan: {
            boxShadow: 'none',
            borderRadius: '0',
          },
        },
      },
      action: {
        DEFAULT: {
          description: 'LikeC4 panel action layer',
          value: {
            color: {
              base: 'likec4.panel.action',
              _disabled: 'likec4.panel.action.disabled',
              _notDisabled: {
                _hover: 'likec4.panel.action.hover',
              },
            },
            cursor: {
              base: 'pointer',
              _disabled: 'not-allowed',
            },
            paddingInline: '2',
            paddingBlock: '1.5',
            border: 'transparent',
            borderRadius: 'sm',
            backgroundColor: {
              _notDisabled: {
                _hover: 'likec4.panel.action.bg.hover',
              },
            },
          },
        },

        filled: {
          description: 'LikeC4 action panel filled layer',
          value: {
            color: {
              base: 'likec4.panel.action',
              _disabled: 'likec4.panel.action.disabled',
              _notDisabled: {
                _hover: 'likec4.panel.action.hover',
              },
            },
            cursor: {
              base: 'pointer',
              _disabled: 'not-allowed',
            },
            paddingInline: '2',
            paddingBlock: '1.5',
            border: 'transparent',
            borderRadius: 'sm',
            backgroundColor: {
              base: 'likec4.panel.action.bg',
              _disabled: 'likec4.panel.action.bg',
              _notDisabled: {
                _hover: 'likec4.panel.action.bg.hover',
              },
            },
          },
        },
      },
    },
    dropdown: {
      description: 'LikeC4 dropdown layer',
      value: {
        zIndex: 'dropdown',
        padding: '2',
        backgroundColor: 'likec4.dropdown.bg',
        border: '1px solid {colors.likec4.dropdown.border}',
        boxShadow: 'lg',
        borderRadius: 'md',
      },
    },
  },
})
