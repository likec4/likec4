import type { CompositionStyles } from '@pandacss/types'
import { defineTextStyles as _defineTextStyles } from '@pandacss/dev'

function defineTextStyles<const T extends CompositionStyles['textStyles']>(definition: T): T {
  return _defineTextStyles(definition) as T
}

/**
 * Text styles are roles: a component picks the role, not a size.
 * Each role carries its color, so `textStyle: 'caption'` looks the same everywhere;
 * set `color` next to it only to deviate (text styles are in the `compositions` layer, `color` wins).
 *
 * Two weights: 400 by default, 500 for titles and the active item. No uppercase.
 * Nothing below 11px, and 11px only for numbers (`count`).
 */
export const textStyles = defineTextStyles({
  pageTitle: {
    description: 'Page title (26px / 500)',
    value: { fontFamily: 'body', fontSize: 'h2', fontWeight: 'medium', lineHeight: 'xs', color: 'text.display' },
  },
  sectionTitle: {
    description: 'Page section, inspector and panel title (18px / 500)',
    value: { fontFamily: 'body', fontSize: 'xl', fontWeight: 'medium', lineHeight: 'xs', color: 'text.heading' },
  },
  body: {
    description: 'Main text, descriptions, field values (14px / 400)',
    value: { fontFamily: 'body', fontSize: 'md', fontWeight: 'normal', lineHeight: 'md', color: 'text.default' },
  },
  control: {
    description: 'Controls: buttons, tabs, list rows (13px / 400; the active item is 500, set by recipes). ' +
      'Used by recipes `button` and `listItem`, prefer them in components',
    value: { fontFamily: 'body', fontSize: 'sm', fontWeight: 'normal', lineHeight: 'sm', color: 'text.default' },
  },
  caption: {
    description: 'Captions, metadata, paths, field labels (12px / 400, dimmed)',
    value: { fontFamily: 'body', fontSize: 'xs', fontWeight: 'normal', lineHeight: 'sm', color: 'text.dimmed' },
  },
  count: {
    description: 'Numbers in counters only (11px / 500, tabular figures)',
    value: {
      fontFamily: 'body',
      fontSize: 'tiny',
      fontWeight: 'medium',
      lineHeight: 'xs',
      fontVariantNumeric: 'tabular-nums',
      color: 'text.dimmed',
    },
  },

  // ---- Deprecated: size-based and uppercase styles, replaced by the roles above ----

  dimmed: {
    DEFAULT: {
      description: 'Deprecated: use `caption`',
      value: {
        fontSize: 'md',
        lineHeight: 'md',
        color: 'text.dimmed',
      },
    },
    xxs: {
      value: {
        fontSize: 'xxs',
        lineHeight: 'xxs',
        color: 'text.dimmed',
      },
    },
    xs: {
      value: {
        fontSize: 'xs',
        lineHeight: 'xs',
        color: 'text.dimmed',
      },
    },
    sm: {
      value: {
        fontSize: 'sm',
        lineHeight: 'sm',
        color: 'text.dimmed',
      },
    },
    md: {
      value: {
        fontSize: 'md',
        lineHeight: 'md',
        color: 'text.dimmed',
      },
    },
  },
  xxs: {
    description: 'Deprecated: use `caption`',
    value: {
      fontSize: 'xxs',
      lineHeight: 'xxs',
    },
  },
  xs: {
    description: 'Deprecated: use `caption`',
    value: {
      fontSize: 'xs',
      lineHeight: 'xs',
    },
  },
  sm: {
    description: 'Deprecated: use `control`',
    value: {
      fontSize: 'sm',
      lineHeight: 'sm',
    },
  },
  md: {
    description: 'Deprecated: use `body`',
    value: {
      fontSize: 'md',
      lineHeight: 'md',
    },
  },
  lg: {
    description: 'Deprecated: use `sectionTitle`',
    value: {
      fontSize: 'lg',
      lineHeight: 'lg',
    },
  },
  xl: {
    description: 'Deprecated: use `sectionTitle`',
    value: {
      fontSize: 'xl',
      lineHeight: 'xl',
    },
  },
  likec4: {
    DEFAULT: {
      description: 'Deprecated: use `body`',
      value: {
        fontSize: 'md',
        lineHeight: 'md',
        fontWeight: 'normal',
        color: 'text',
      },
    },
    panel: {
      DEFAULT: {
        description: 'Deprecated: use `control`',
        value: {
          fontSize: 'sm',
          lineHeight: 'sm',
          fontWeight: 'medium',
          color: 'likec4.panel.text',
        },
      },
      action: {
        description: 'Deprecated: use recipe `button`',
        value: {
          fontSize: 'sm',
          lineHeight: 'sm',
          fontWeight: 'medium',
          color: {
            base: 'control.text',
            _hover: 'control.text.hover',
          },
        },
      },
    },
  },

  // Markdown headings (and Mantine Title until it moves to pageTitle / sectionTitle)
  h1: {
    value: {
      fontFamily: 'display',
      fontWeight: 'bold',
      fontSize: 'h1',
      lineHeight: 'snug',
      letterSpacing: 'display',
      color: 'text.display',
    },
  },
  h2: {
    value: {
      fontFamily: 'display',
      fontWeight: 'bold',
      fontSize: 'h2',
      lineHeight: 'snug',
      letterSpacing: 'display',
      color: 'text.display',
    },
  },
  h3: {
    value: { fontFamily: 'display', fontWeight: 'bold', fontSize: 'h3', lineHeight: 'snug', color: 'text.heading' },
  },
  h4: {
    value: { fontFamily: 'display', fontWeight: 'bold', fontSize: 'h4', lineHeight: 'snug', color: 'text.heading' },
  },
  h5: {
    value: { fontFamily: 'display', fontWeight: 'bold', fontSize: 'h5', lineHeight: 'snug', color: 'text.heading' },
  },
  h6: {
    value: { fontFamily: 'display', fontWeight: 'bold', fontSize: 'h6', lineHeight: 'snug', color: 'text.heading' },
  },
  lead: {
    description: 'Deprecated: use `body`',
    // measure cap (sizes.measure.lead) is applied by consumers — textStyles cover typography only
    value: { fontFamily: 'body', fontSize: 'lg', lineHeight: 'lg', color: 'text.dimmed' },
  },
  small: {
    description: 'Deprecated: use `caption`',
    value: { fontFamily: 'body', fontSize: 'sm', color: 'text.dimmed' },
  },
  fieldLabel: {
    description: 'Deprecated: no uppercase, use `caption` for the label and `body` for the value',
    value: {
      fontFamily: 'body',
      fontWeight: 'semibold',
      fontSize: 'micro',
      lineHeight: 'tight',
      textTransform: 'uppercase',
      letterSpacing: 'caps.label',
      color: 'text/60',
    },
  },
  eyebrow: {
    description: 'Deprecated: no uppercase, use `caption`',
    value: {
      fontFamily: 'mono',
      fontWeight: 'medium',
      fontSize: 'xxs',
      textTransform: 'uppercase',
      letterSpacing: 'caps',
      color: 'text.subtle',
    },
  },
})
