import { defineSemanticTokens } from '@pandacss/dev'
import { mergeDeep } from 'remeda'
import { accent } from './semantic-colors.accent.ts'
import { border } from './semantic-colors.border.ts'
import { control } from './semantic-colors.control.ts'
import { deprecatedColors } from './semantic-colors.deprecated.ts'
import { diagram, likec4 } from './semantic-colors.likec4.ts'
import { mark, status } from './semantic-colors.status.ts'
import { subflow } from './semantic-colors.subflow.ts'
import { surface } from './semantic-colors.surface.ts'
import { text } from './semantic-colors.text.ts'

/**
 * Semantic color tokens. Components use only these, never raw ramps
 * (`mantine.*`, `likec4.accent.N`), hex values or Mantine CSS variables.
 *
 * UI chrome:
 * - `surface` — backgrounds, by level (canvas → default → popover)
 * - `text` — text steps (display → heading → DEFAULT → dimmed → subtle)
 * - `border` — borders and the focus ring
 * - `accent` — selection, focus, the main action
 * - `control` — neutral colors of controls: buttons, tabs, toggles, list rows
 * - `status` — success, warning, danger
 * - `mark` — highlighted text (search matches)
 *
 * Domain (model and diagram):
 * - `diagram` — canvas background and pattern
 * - `likec4` — tags, model diff, layout drift, walkthrough
 * - `subflow` — sequence fragments, via `colorPalette`
 *
 * See DESIGN.md in the repository root for when to use what.
 */
const current = defineSemanticTokens.colors({
  surface,
  text,
  border,
  accent,
  control,
  status,
  mark,
  diagram,
  likec4,
  subflow,
})

export const colors = defineSemanticTokens.colors(mergeDeep(current, deprecatedColors))
