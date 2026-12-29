import { mapValues } from 'remeda'
import { tagColors } from './semantic-colors.tags.ts'
import { alias, black, legacy, orange, value, yellow } from './value.ts'

/**
 * Deprecated color tokens, kept until all consumers are migrated.
 *
 * - `alias(...)` resolves to exactly the same value as its replacement: migrating is a rename.
 * - `legacy(...)` keeps its own value: migrating changes the look slightly, do it deliberately.
 *
 * Merged into the semantic tokens in `semantic-colors.ts`.
 */
export const deprecatedColors = {
  text: {
    'non-essential': alias('text.subtle'),
    'on-primary': alias('accent.filled.text'),
    'on-inverse': value({
      description: 'Deprecated, no direct replacement: use `accent.filled.text` on accent fills, ' +
        '`status.*.filled.text` on status fills',
      deprecated: 'no direct replacement, see description',
      value: 'rgba(255,255,255,0.92)',
      dark: 'rgba(0,0,0,0.88)',
    }),
    warning: alias('status.warning.light.text'),
  },

  border: {
    outline: legacy('border.focus', '{colors.likec4.accent.7}'),
  },

  disabled: {
    body: alias('surface.disabled'),
    text: alias('text.disabled'),
    border: alias('border.disabled'),
  },

  highlight: {
    body: alias('mark'),
    text: alias('mark.text'),
  },

  warning: {
    body: legacy('status.warning.light', { value: yellow[2], dark: yellow[5] }),
    text: legacy('status.warning.light.text', black),
  },

  primary: {
    body: {
      DEFAULT: alias('accent.filled'),
      hover: alias('accent.filled.hover'),
      focused: alias('accent.filled.active'),
      light: alias('accent.light'),
      lightHover: alias('accent.light.hover'),
    },
    text: {
      DEFAULT: alias('accent.filled.text'),
      light: alias('accent.light.text'),
    },
    border: {
      DEFAULT: alias('accent.filled.border'),
      hover: legacy('accent.filled.border', '{colors.likec4.accent.5}'),
      focused: legacy('border.focus', '{colors.likec4.accent.7}'),
    },
  },

  likec4: {
    // `bg` / `bg.hover` became the tag token itself and `hover`
    tag: {
      bg: {
        DEFAULT: alias('likec4.tag'),
        hover: alias('likec4.tag.hover'),
      },
      ...mapValues(tagColors, (_, color) => ({
        bg: {
          DEFAULT: alias(`likec4.tag.${color}`),
          hover: alias(`likec4.tag.${color}.hover`),
        },
      })),
    },
    panel: {
      bg: {
        DEFAULT: alias('surface.default'),
      },
      border: alias('border.subtle'),
      text: {
        DEFAULT: legacy('text', '{colors.text.default/85}'),
        dimmed: alias('text.dimmed'),
      },
      action: {
        DEFAULT: alias('control.text'),
        disabled: alias('control.text.disabled'),
        hover: alias('control.text.hover'),
        bg: {
          DEFAULT: alias('control'),
          hover: alias('control.hover'),
        },
        warning: {
          DEFAULT: legacy('status.warning.light.text', orange[6]),
          hover: legacy('status.warning.light.text', { value: orange[7], dark: orange[5] }),
          bg: {
            DEFAULT: alias('status.warning.light'),
            hover: alias('status.warning.light.hover'),
          },
        },
      },
    },
    dropdown: {
      bg: {
        DEFAULT: alias('surface.popover'),
      },
      border: alias('border.subtle'),
    },
    overlay: {
      backdrop: {
        DEFAULT: alias('surface.backdrop'),
      },
      body: {
        DEFAULT: alias('surface.default'),
      },
      border: legacy('border.default', '{colors.border.default/50}'),
    },
  },
}
