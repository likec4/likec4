import { defineLayerStyles } from '@pandacss/dev'

/**
 * Layer styles are surfaces and interactive states: background, border, radius, shadow and color.
 * No sizes or paddings: recipes (`button`, `listItem`) compose a layer style with a text style and add sizes.
 */
export const layerStyles = /* @__PURE__ */ defineLayerStyles({
  surface: {
    canvas: {
      description: 'Canvas level: diagram canvas and page background. No border, no shadow',
      value: {
        backgroundColor: 'surface.canvas',
      },
    },

    panel: {
      description: 'Panel level: side panels, inspector, floating panels over the canvas. ' +
        'Hairline border and a soft shadow; the shadow is dropped when docked ([data-docked])',
      value: {
        backgroundColor: 'surface.default',
        border: '1px solid {colors.border.subtle}',
        borderRadius: 'panel',
        boxShadow: {
          base: 'panel',
          _reduceGraphicsOnPan: 'none',
        },
        '&:is([data-docked])': {
          boxShadow: 'none',
        },
      },
    },

    popover: {
      description: 'Popover level: menus, view browser, link previews. The only shadow over a panel',
      value: {
        backgroundColor: 'surface.popover',
        border: '1px solid {colors.border.subtle}',
        borderRadius: 'popover',
        boxShadow: {
          base: 'popover',
          _reduceGraphicsOnPan: 'none',
        },
      },
    },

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
          base: 'status.warning.light.text',
          _hover: 'status.warning.light.text',
        },
        borderRadius: 'sm',
        backgroundColor: 'status.warning.light',
        _hover: {
          backgroundColor: 'status.warning.light.hover',
        },
      },
    },
  },

  button: {
    default: {
      description: 'Default button: no background until hover, active (pressed, current) ' +
        'and expanded (its menu is open) get a gray fill',
      value: {
        color: {
          base: 'control.text',
          _expanded: 'text.bright',
          // the activated selector is more specific than the disabled one: repeat disabled inside it
          _activated: {
            base: 'text.bright',
            _disabled: 'control.text.disabled',
          },
          _disabled: 'control.text.disabled',
          _notDisabled: {
            _hover: 'control.text.hover',
          },
        },
        backgroundColor: {
          base: 'transparent',
          _expanded: 'control',
          _activated: 'control',
          _notDisabled: {
            _hover: 'control.hover',
            _expanded: {
              _hover: 'control',
            },
            _activated: {
              _hover: 'control',
            },
          },
        },
      },
    },
    accent: {
      description: 'Accent button: the main action on screen (one per screen)',
      value: {
        color: {
          base: 'accent.filled.text',
          _notDisabled: {
            _hover: 'accent.filled.text.hover',
          },
          _disabled: 'text.disabled',
        },
        backgroundColor: {
          base: 'accent.filled',
          // the activated selector is more specific than the disabled one: repeat disabled inside it
          _activated: {
            base: 'accent.filled.active',
            _disabled: 'surface.disabled',
          },
          _notDisabled: {
            _hover: 'accent.filled.hover',
            _active: 'accent.filled.active',
          },
          _disabled: 'surface.disabled',
        },
      },
    },
    outline: {
      description:
        'Outline button: the default button with a border, for the secondary actions beside an accent one. ' +
        'Hover fills it gray and makes the border stronger',
      value: {
        color: {
          base: 'control.text',
          _activated: {
            base: 'text.bright',
            _disabled: 'control.text.disabled',
          },
          _disabled: 'control.text.disabled',
          _notDisabled: {
            _hover: 'control.text.hover',
          },
        },
        backgroundColor: {
          base: 'transparent',
          _activated: 'control',
          _notDisabled: {
            _hover: 'control.hover',
          },
        },
        border: '1px solid',
        borderColor: {
          base: 'border.default',
          _disabled: 'border.disabled',
          _notDisabled: {
            _hover: 'border.strong',
          },
        },
      },
    },
    sunken: {
      description: 'Sunken button: recessed into the panel like a field, for a trigger that opens a search ' +
        'or a picker. Hover lightens the fill, the label goes bright',
      value: {
        color: {
          base: 'control.text',
          _notDisabled: {
            _hover: 'control.text.hover',
          },
          _disabled: 'control.text.disabled',
        },
        backgroundColor: {
          base: 'surface.sunken',
          _notDisabled: {
            _hover: 'surface.sunken.hover',
          },
          _disabled: 'surface.disabled',
        },
        // Light: the fill is a few percent off white, only the hairline shows the button.
        // Dark: no visible border, but it stays transparent so forced-colors mode still draws an edge
        border: '1px solid',
        borderColor: {
          base: 'surface.sunken.border',
          _dark: 'transparent',
        },
      },
    },
    light: {
      description: 'Light accent button: secondary emphasis, active filter or toggle',
      value: {
        color: {
          base: 'accent.light.text',
          _notDisabled: {
            _hover: 'accent.light.text.hover',
          },
          _disabled: 'text.disabled',
        },
        backgroundColor: {
          base: 'accent.light',
          // the activated selector is more specific than the disabled one: repeat disabled inside it
          _activated: {
            base: 'accent.light.active',
            _disabled: 'surface.disabled',
          },
          _notDisabled: {
            _hover: 'accent.light.hover',
            _active: 'accent.light.active',
          },
          _disabled: 'surface.disabled',
        },
      },
    },
  },

  listItem: {
    description: 'List row: hover tint; expanded row (open folder, part of the path) in gray `control`; ' +
      'selected / current row in light accent. Only one row per list should be activated. ' +
      'Inside an activated row `text.dimmed` (and `caption`) becomes `accent.light.text.dimmed`, ' +
      'and icons of model objects (`likec4.view`, `likec4.element`) take the color of the row',
    value: {
      '--colors-text-dimmed': {
        _activated: '{colors.accent.light.text.dimmed}',
      },
      // a violet view icon or a blue element icon fights the accent fill: in the current row they follow its text
      '--colors-likec4-view': {
        _activated: 'currentColor',
      },
      '--colors-likec4-element': {
        _activated: 'currentColor',
      },
      color: {
        base: 'text.default',
        _activated: {
          base: 'accent.light.text',
          _disabled: 'text.disabled',
        },
        _disabled: 'text.disabled',
      },
      backgroundColor: {
        base: 'transparent',
        _expanded: 'control',
        _activated: 'accent.light',
        _notDisabled: {
          _hover: 'control.hover',
          _expanded: {
            _hover: 'control',
          },
          _activated: {
            _hover: 'accent.light.hover',
          },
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
        backgroundColor: 'likec4.tag',
        _hover: {
          backgroundColor: 'likec4.tag.hover',
        },
        border: 'none',
        borderRadius: 3,
      },
    },
    panel: {
      DEFAULT: {
        description: 'Deprecated: use `surface.panel`',
        value: {
          padding: '1',
          borderRadius: '0',
          backgroundColor: 'surface.default',
          border: '1px solid {colors.border.subtle}',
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
          description: 'Deprecated: use recipe `button`',
          value: {
            color: {
              base: 'control.text',
              _disabled: 'control.text.disabled',
              _notDisabled: {
                _hover: 'control.text.hover',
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
                _hover: 'control.hover',
              },
            },
          },
        },

        filled: {
          description: 'Deprecated: use recipe `button`',
          value: {
            color: {
              base: 'control.text',
              _disabled: 'control.text.disabled',
              _notDisabled: {
                _hover: 'control.text.hover',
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
            // the fill is already one step above hover: only the text reacts
            backgroundColor: 'control',
          },
        },
      },
    },
    dropdown: {
      description: 'Deprecated: use `surface.popover`',
      value: {
        zIndex: 'dropdown',
        padding: '2',
        backgroundColor: 'surface.popover',
        border: '1px solid {colors.border.subtle}',
        boxShadow: 'lg',
        borderRadius: 'md',
      },
    },
  },
})
