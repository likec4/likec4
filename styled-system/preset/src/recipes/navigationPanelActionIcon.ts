import { defineRecipe } from '@pandacss/dev'

export const navigationPanelActionIcon = defineRecipe({
  className: 'likec4-navigation-panel-icon',
  jsx: ['PanelActionIcon'],
  description: 'ActionIcon for navigation panel',
  base: {
    color: {
      base: 'control.text',
      _disabled: 'control.text.disabled',
      _notDisabled: {
        _hover: 'control.text.hover',
      },
    },
    _disabled: {
      opacity: 0.5,
    },
  },
  variants: {
    variant: {
      'default': {
        backgroundColor: {
          base: 'transparent',
          _notDisabled: {
            _hover: 'control.hover',
          },
        },
      },
      'filled': {
        // the fill is already one step above hover: only the text reacts
        backgroundColor: 'control',
      },
    },
    type: {
      'default': {},
      'warning': {
        color: {
          base: 'likec4.panel.action.warning',
          _hover: 'likec4.panel.action.warning.hover',
        },
      },
    },
  },
  compoundVariants: [{
    type: 'warning',
    variant: 'filled',
    css: {
      backgroundColor: {
        base: 'status.warning.light',
        _hover: 'status.warning.light.hover',
      },
    },
  }],
  defaultVariants: {
    variant: 'default',
    type: 'default',
  },
  staticCss: ['*'],
})
