import type { LikeC4Services } from '../module'
import { FqnRef } from '@likec4/core'
import { type LangiumDocument, type ValidationAcceptor, type ValidationCheck, AstUtils } from 'langium'
import { once } from 'remeda'
import { ast } from '../ast'
import { relationFingerprint } from '../model/relationFingerprint'
import { projectIdFrom, safeCall } from '../utils'
import { tryOrLog } from './_shared'

type SingleValueField = 'summary' | 'description' | 'technology'

type ParsedSingleValues = {
  summary?: unknown
  description?: unknown
  descriptionFile?: unknown
  technology?: unknown
}

const defines = (parsed: ParsedSingleValues, field: SingleValueField): boolean =>
  field === 'description' ? !!parsed.description || !!parsed.descriptionFile : !!parsed[field]

const projectDocs = (services: LikeC4Services, doc: LangiumDocument) =>
  services.shared.workspace.LangiumDocuments.projectDocuments(projectIdFrom(doc)).toArray()

const isSameExtend = (doc: LangiumDocument, astPath: string) => (other: LangiumDocument, otherAstPath: string) =>
  other.uri.toString() === doc.uri.toString() && otherAstPath === astPath

const titleErrors = {
  element: 'Extend cannot set the title',
  relationship: 'Extend cannot set the title, it identifies the relationship',
}

function reportConflicts(
  props: ReadonlyArray<ast.ElementStringProperty | ast.RelationStringProperty>,
  subject: 'element' | 'relationship',
  isDefinedBySubject: (field: SingleValueField) => boolean,
  isSetByAnotherExtend: (field: SingleValueField) => boolean,
  accept: ValidationAcceptor,
) {
  for (const prop of props) {
    if (prop.key === 'title') {
      accept('error', titleErrors[subject], { node: prop, property: 'key' })
      continue
    }
    const field = prop.key
    if (isDefinedBySubject(field)) {
      accept('error', `The ${subject} already has a ${field}, extend can set it only when it is missing`, {
        node: prop,
        property: 'key',
      })
      continue
    }
    if (isSetByAnotherExtend(field)) {
      accept('error', `Another extend of this ${subject} also sets the ${field}`, {
        node: prop,
        property: 'key',
      })
    }
  }
}

/**
 * `extend` sets `description`, `summary` and `technology` only when the element does not have them:
 * neither in the element itself nor in another `extend` of it. It never sets the `title`.
 */
export const extendElementChecks = (services: LikeC4Services): ValidationCheck<ast.ExtendElement> => {
  const modelParser = services.likec4.ModelParser

  return tryOrLog((el, accept) => {
    const props = el.body.props.filter(ast.isElementStringProperty)
    if (props.length === 0) {
      return
    }
    if (ast.isDiffAdd(el.$container)) {
      for (const prop of props) {
        accept('error', 'Inside a diff, extend can only add tags, links and metadata', {
          node: prop,
          property: 'key',
        })
      }
      return
    }

    const element = el.element.el.ref
    if (!element) {
      return
    }
    const parsedElement = safeCall(() => modelParser.forDocument(AstUtils.getDocument(element)).parseElement(element))
    if (!parsedElement) {
      return
    }

    // Reading every document of the project is expensive, only do it when a field is not set by the element
    const otherExtends = once(() => {
      const doc = AstUtils.getDocument(el)
      const isThis = isSameExtend(doc, modelParser.forDocument(doc).getAstNodePath(el))
      return projectDocs(services, doc).flatMap(d =>
        (d.c4ExtendElements ?? []).filter(ext => ext.id === parsedElement.id && !isThis(d, ext.astPath))
      )
    })

    reportConflicts(
      props,
      'element',
      field => defines(parsedElement, field),
      field => otherExtends().some(ext => defines(ext, field)),
      accept,
    )
  })
}

/**
 * `extend a -> b` sets `description` and `technology` only when the relationship does not have them:
 * neither in the relationship itself nor in another `extend` of it. It never sets the `title`.
 */
export const extendRelationSingleValueChecks = (services: LikeC4Services): ValidationCheck<ast.ExtendRelation> => {
  const modelParser = services.likec4.ModelParser

  return tryOrLog((el, accept) => {
    const props = el.body.props.filter(ast.isRelationStringProperty)
    // Relation extends inside a diff are reported by the diff checks
    if (props.length === 0 || ast.isDiffAdd(el.$container)) {
      return
    }
    const doc = AstUtils.getDocument(el)
    const parser = modelParser.forDocument(doc)
    const source = safeCall(() => parser.parseFqnRef(el.source))
    const target = safeCall(() => parser.parseFqnRef(el.target))
    if (!source || !target || !FqnRef.isModelRef(source) && !FqnRef.isImportRef(source)) {
      return
    }
    if (!FqnRef.isModelRef(target) && !FqnRef.isImportRef(target)) {
      return
    }
    const { title = '' } = parser.parseBaseProps({}, { title: el.title })
    const fingerprint = relationFingerprint({
      source,
      target,
      kind: (el.kind ?? el.dotKind?.kind)?.ref?.name,
      title,
      isBidirectional: el.isBidirectional || undefined,
    })

    const docs = once(() => projectDocs(services, doc))
    const relations = once(() =>
      docs().flatMap(d => (d.c4Relations ?? []).filter(rel => relationFingerprint(rel) === fingerprint))
    )
    const otherExtends = once(() => {
      const isThis = isSameExtend(doc, parser.getAstNodePath(el))
      return docs().flatMap(d =>
        (d.c4ExtendRelations ?? []).filter(ext => ext.id === fingerprint && !isThis(d, ext.astPath))
      )
    })

    reportConflicts(
      props,
      'relationship',
      field => relations().some(rel => defines(rel, field)),
      field => otherExtends().some(ext => defines(ext, field)),
      accept,
    )
  })
}
