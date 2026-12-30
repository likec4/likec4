import { parse, stringify } from 'jsurl2'
import { z } from 'zod'
import { ExpandedElementSchema, SAVED_TAB_VERSION, SavedTabSchema } from './tab.state'

/**
 * A saved tab in a shared link, with all it has. The version is the last one, so that a link that was cut does not fit
 */
const SharedTabSchema = SavedTabSchema.extend({
  // without the preprocess of the saved one: a codec cannot write what has it
  expandedElement: ExpandedElementSchema.nullable(),
  version: z.literal(SAVED_TAB_VERSION),
})

export type SharedTab = z.infer<typeof SharedTabSchema>

/**
 * A saved tab as text for a URL, in JSURL2.
 *
 * Put the text in a URL as it is: `URLSearchParams`, and the router with it, would escape its brackets and tildes.
 * Do not use the `short` option: what finds links in a text would leave out an unclosed bracket.
 */
export const SharedTabCodec = z.codec(z.string(), SharedTabSchema, {
  decode: text => parse<z.input<typeof SharedTabSchema>>(text),
  encode: tab => stringify(tab),
})
