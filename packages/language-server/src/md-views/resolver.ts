import type { LikeC4Model } from '@likec4/core/model'
import type { UnknownParsed } from '@likec4/core/types'
import type { MarkdownViewResolver } from '../markdown-views'
import { isThemeColor } from '@likec4/core/styles'
import { _type } from '@likec4/core/types'
import { isAncestor } from '@likec4/core/utils'

/**
 * Creates the model lookups for the semantic validation of a Markdown view document.
 *
 * Views of the document itself are not visible to the resolver ({@link MarkdownViewResolver.viewType}
 * returns `null` for them): so the view id of the document resolves only if another view
 * (DSL or another Markdown document) has the same id, i.e. there is a conflict.
 *
 * @param model parsed model of the project that owns the document
 * @param docUri URI of the validated document
 */
export function createMarkdownViewResolver(
  model: LikeC4Model<UnknownParsed>,
  docUri: string,
): MarkdownViewResolver {
  const { elements, views, specification } = model.$data
  return {
    hasElement(fqn) {
      return Object.hasOwn(elements, fqn) || model.findElement(fqn) !== null
    },
    isAncestor(ancestor, descendant) {
      return isAncestor(ancestor, descendant)
    },
    hasRelationshipKind(kind) {
      return Object.hasOwn(specification.relationships, kind)
    },
    hasColor(color) {
      return isThemeColor(color) || (!!specification.customColors && Object.hasOwn(specification.customColors, color))
    },
    viewType(id) {
      const view = Object.hasOwn(views, id) ? views[id] : undefined
      if (!view || view.docUri === docUri) {
        return null
      }
      return view[_type]
    },
  }
}
