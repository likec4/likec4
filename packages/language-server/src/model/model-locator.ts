import type * as c4 from '@likec4/core'
import type { AstNodeDescription, Cancellation, CstNode, LangiumDocument, LangiumDocuments } from 'langium'
import type { Location, Range } from 'vscode-languageserver-types'
import type { LikeC4AstNode, ParsedAstElement, ParsedAstView, ParsedLikeC4LangiumDocument } from '../ast'
import type { TextRange } from '../markdown-views'
import type { MarkdownViewSource } from '../md-views'
import type { LikeC4Services } from '../module'
import type { ProjectsManager } from '../workspace'
import type { DeploymentsIndex } from './deployments-index'
import type { FqnIndex } from './fqn-index'
import type { LikeC4ModelParser } from './model-parser'
import { type Tag, splitGlobalFqn } from '@likec4/core'
import { LikeC4Styles } from '@likec4/core/styles'
import { ifilter, invariant, toArray } from '@likec4/core/utils'
import { loggable } from '@likec4/log'
import { AstUtils, DocumentState, GrammarUtils } from 'langium'
import { flatMap, isString, pipe } from 'remeda'
import { URI } from 'vscode-uri'
import { ast } from '../ast'
import { logger as serverLogger } from '../logger'
import { projectIdFrom } from '../utils'

const { findNodeForKeyword, findNodeForProperty, findNodesForProperty } = GrammarUtils
const { getDocument, streamAllContents } = AstUtils

const logger = serverLogger.getChild('locator')

/** Result of locating a view: document, view AST, and view block node. */
export type ViewLocateResult = {
  doc: ParsedLikeC4LangiumDocument
  view: ParsedAstView
  viewAst: ast.LikeC4View
}

/**
 * Locates elements, views, and documents in the LikeC4 model by FQN or AST node.
 * Used by LSP features (hover, go-to-definition, document tags, etc.).
 */
export class LikeC4ModelLocator {
  private fqnIndex: FqnIndex
  private deploymentsIndex: DeploymentsIndex
  private langiumDocuments: LangiumDocuments
  private parser: LikeC4ModelParser
  private projects: ProjectsManager

  constructor(private services: LikeC4Services) {
    this.fqnIndex = services.likec4.FqnIndex
    this.deploymentsIndex = services.likec4.DeploymentsIndex
    this.langiumDocuments = services.shared.workspace.LangiumDocuments
    this.parser = services.likec4.ModelParser
    this.projects = services.shared.workspace.ProjectsManager
  }

  /**
   * Returns the parsed documents
   */
  private documents(projectId: c4.ProjectId) {
    return this.parser.documents(projectId)
  }

  /**
   * Markdown view documents (`*.c4.md`), accessed lazily (no cycles in constructors)
   */
  private get markdownViews() {
    return this.services.likec4.MarkdownViews
  }

  /**
   * Markdown document that provides the view, without checking DSL views.
   * As in the model builder: the first document (by URI) with this view id.
   */
  private findMarkdownViewSource(viewId: c4.ViewId, projectId: c4.ProjectId): MarkdownViewSource | null {
    return this.markdownViews.documents(projectId).find(doc => doc.parsed.view?.id === viewId) ?? null
  }

  /**
   * Returns the Markdown document (`*.c4.md`) that defines the view of the project,
   * or `null` if the view is defined in DSL (DSL views win on id conflicts) or not found.
   *
   * Markdown views are read-only: they are not Langium documents, and are not changed by the language server.
   */
  public locateMarkdownView(viewId: c4.ViewId, projectId?: c4.ProjectId | undefined): MarkdownViewSource | null {
    const project = this.projects.ensureProjectId(projectId)
    if (this.locateViewAst(viewId, project)) {
      return null
    }
    return this.findMarkdownViewSource(viewId, project)
  }

  /**
   * Converts a range of the Markdown document (UTF-16 offsets) to an LSP location
   */
  private markdownLocation(source: MarkdownViewSource, range: TextRange): Location {
    return {
      uri: source.uri.toString(),
      range: {
        start: source.textDocument.positionAt(range.start),
        end: source.textDocument.positionAt(range.end),
      },
    }
  }

  /**
   * Get parsed element by AST node or by FQN (and optional projectId).
   * @param args - Either [element AST], [fqn], or [fqn, projectId]
   * @returns { projectId, element, document } or null if not found
   */
  public getParsedElement(
    ...args: [ast.Element] | [c4.Fqn] | [c4.Fqn, c4.ProjectId]
  ): null | {
    projectId: c4.ProjectId
    element: ParsedAstElement
    document: LangiumDocument
  } {
    try {
      let astNodeOrFqn: ast.Element | c4.Fqn
      let projectId: c4.ProjectId
      if (args.length === 2) {
        astNodeOrFqn = args[0]
        projectId = args[1]
      } else {
        astNodeOrFqn = args[0]
        projectId = isString(astNodeOrFqn) ? this.projects.ensureProjectId() : projectIdFrom(astNodeOrFqn)
      }

      if (isString(astNodeOrFqn)) {
        const fqn = astNodeOrFqn
        const entry = this.fqnIndex.byFqn(projectId, fqn).head()
        if (!entry) {
          return null
        }
        const document = this.langiumDocuments.getDocument(entry.documentUri)
        const element = this.findParsedElementByFqnIn(fqn, document)
        return element && document ? { projectId, element, document } : null
      }

      const fqn = this.fqnIndex.getFqn(astNodeOrFqn)
      const document = getDocument(astNodeOrFqn)
      const element = this.findParsedElementByFqnIn(fqn, document)
      return element && document ? { projectId, element, document } : null
    } catch (e) {
      logger.debug(loggable(e))
      return null
    }
  }

  private findParsedElementByFqnIn(fqn: c4.Fqn, doc: LangiumDocument | undefined): ParsedAstElement | undefined {
    if (!doc) {
      return undefined
    }
    return this.parser.parse(doc).c4Elements.find(e => e.id === fqn)
  }

  /**
   * Get LSP Location for an element by FQN (and optional projectId).
   * @param fqn - Fully qualified name (may include project prefix)
   * @param projectId - Optional project scope
   * @param property - Optional property (e.g. `technology`); falls back to the element name if not declared
   * @returns Location or null
   */
  public locateElement(
    fqn: c4.Fqn,
    projectId?: c4.ProjectId | undefined,
    property?: string | undefined,
  ): Location | null {
    let [_projectId, _fqn] = splitGlobalFqn(fqn)
    _projectId ??= this.projects.ensureProjectId(projectId)
    const entry = this.fqnIndex.byFqn(_projectId, _fqn).head()
    const docsegment = entry?.nameSegment ?? entry?.selectionSegment
    if (!entry || !docsegment) {
      return null
    }
    return {
      uri: entry.documentUri.toString(),
      range: (property && this.propertyRange(entry, property)) || docsegment.range,
    }
  }

  /**
   * Range of the declaration that supplies a property of the element or deployment node behind
   * `entry`, with the parser's precedence: an inline value after the name wins over the body,
   * a `descriptionFile` supplies the description, and the icon falls back to the first style block.
   */
  private propertyRange(entry: AstNodeDescription, property: string): Range | undefined {
    const doc = this.langiumDocuments.getDocument(entry.documentUri)
    if (!doc) {
      return undefined
    }
    const node = this.services.workspace.AstNodeLocator.getAstNode(doc.parseResult.value, entry.path)
    if (!ast.isElement(node) && !ast.isDeploymentNode(node) && !ast.isDeployedInstance(node)) {
      return undefined
    }
    // Inline strings after the name: title, summary and technology (elements), title and summary (deployments)
    const index = (ast.isElement(node) ? ['title', 'summary', 'technology'] : ['title', 'summary']).indexOf(property)
    const inlineValue = ast.isElement(node) ? node.props[index] : index === 0 ? node.title : node.summary
    // The parser falls back to the body for an empty inline summary
    const inline = index >= 0 && inlineValue !== undefined && (property !== 'summary' || inlineValue !== '')
      ? ast.isElement(node)
        ? findNodesForProperty(node.$cstNode, 'props')[index]
        : findNodeForProperty(node.$cstNode, property)
      : undefined
    if (inline) {
      return inline.range
    }
    const props: ReadonlyArray<LikeC4AstNode> = node.body?.props ?? []
    switch (true) {
      case property === 'tags':
        return node.body?.tags?.$cstNode?.range
      case property === 'metadata':
        return props.find(ast.isMetadataProperty)?.$cstNode?.range
      case property === 'description' && props.some(ast.isDescriptionFileProperty):
        return props.findLast(ast.isDescriptionFileProperty)?.$cstNode?.range
      // The model exposes `link` declarations as `links`; each one applies, so take the first
      case property === 'links' || property === 'link':
        return props.find(ast.isLinkProperty)?.$cstNode?.range
      case property === 'icon': {
        // As in the parser: a valid icon on the node wins, then the first style block supplies it.
        // A repeated icon is invalid, so the style can supply it even when the node declares one.
        const { isValid } = this.parser.forDocument(doc)
        const icon = props.find(ast.isIconProperty)
        const styleIcon = props.find(ast.isElementStyleProperty)?.props.filter(ast.isIconProperty).findLast(isValid)
        return (icon && isValid(icon) ? icon : styleIcon ?? icon)?.$cstNode?.range
      }
      default: {
        const matches = props.filter(p => 'key' in p && p.key === property)
        // As in the parser: a later string property overrides an earlier one, the first `style` applies
        const match = matches.every(ast.isElementStringProperty) ? matches.at(-1) : matches[0]
        return match?.$cstNode?.range
      }
    }
  }

  public locateDeploymentElement(
    deploymentFqn: c4.DeploymentFqn,
    projectId?: c4.ProjectId | undefined,
    property?: string | undefined,
  ): Location | null {
    // let [_projectId, _fqn] = splitGlobalFqn(fqn)
    const _projectId = this.projects.ensureProjectId(projectId)
    // TODO: remove this cast to Fqn
    const fqn = deploymentFqn as unknown as c4.Fqn
    const entry = this.deploymentsIndex.byFqn(_projectId, fqn).head()
    const docsegment = entry?.nameSegment ?? entry?.selectionSegment
    if (!entry || !docsegment) {
      return null
    }
    return {
      uri: entry.documentUri.toString(),
      range: (property && this.propertyRange(entry, property)) || docsegment.range,
    }
  }

  public locateRelation(relationId: c4.RelationId, projectId?: c4.ProjectId): Location | null {
    const project = this.projects.ensureProjectId(projectId)
    for (const doc of this.documents(project)) {
      const relation = doc.c4Relations.find(r => r.id === relationId)
        ?? doc.c4DeploymentRelations.find(r => r.id === relationId)
      if (!relation) {
        continue
      }
      const node = this.services.workspace.AstNodeLocator.getAstNode(
        doc.parseResult.value,
        relation.astPath,
      )
      if (!ast.isRelation(node) && !ast.isDeploymentRelation(node)) {
        continue
      }

      let targetNode = node.kind ? findNodeForProperty(node.$cstNode, 'kind') : undefined
      targetNode ??= node.dotKind ? findNodeForProperty(node.$cstNode, 'dotKind') : undefined
      targetNode ??= findNodeForKeyword(node.$cstNode, '->')
      targetNode ??= findNodeForProperty(node.$cstNode, 'title')
      targetNode ??= findNodeForProperty(node.$cstNode, 'target')
      targetNode ??= node.$cstNode

      if (!targetNode) {
        continue
      }

      return {
        uri: doc.uri.toString(),
        range: {
          start: targetNode.range.start,
          end: targetNode.range.start,
        },
      }
    }
    return null
  }

  public locateViewAst(
    viewId: c4.ViewId,
    projectId?: c4.ProjectId | undefined,
  ): null | ViewLocateResult {
    const project = this.projects.ensureProjectId(projectId)
    for (const doc of this.documents(project)) {
      const view = doc.c4Views.find(r => r.id === viewId)
      if (!view) {
        continue
      }
      const viewAst = this.services.workspace.AstNodeLocator.getAstNode(
        doc.parseResult.value,
        view.astPath,
      )
      if (ast.isLikeC4View(viewAst)) {
        return {
          doc,
          view,
          viewAst,
        }
      }
    }
    return null
  }

  /**
   * Get LSP Location for a view by id (and optional projectId).
   * @param viewId - View id
   * @param projectId - Optional project scope
   * @returns Location or null
   */
  public locateView(viewId: c4.ViewId, projectId?: c4.ProjectId): Location | null {
    const project = this.projects.ensureProjectId(projectId)
    const res = this.locateViewAst(viewId, project)
    if (!res) {
      // Markdown view: the `id` in the frontmatter, or the H1
      const markdown = this.findMarkdownViewSource(viewId, project)
      return markdown ? this.markdownLocation(markdown, markdown.parsed.idRange) : null
    }
    const node = res.viewAst
    let targetNode = node.name ? findNodeForProperty(node.$cstNode, 'name') : undefined
    targetNode ??= findNodeForKeyword(node.$cstNode, 'view')
    targetNode ??= node.$cstNode
    if (!targetNode) {
      return null
    }
    return {
      uri: res.doc.uri.toString(),
      range: {
        start: targetNode.range.start,
        end: targetNode.range.start,
      },
    }
  }

  /**
   * Returns an array of tags with their name, color, range and whether they are defined in the specification or not.
   * If the document is not linked, it will wait until it is linked before locating the tags.
   *
   * If the document does not belong to any project, it will return null.
   */
  public async locateDocumentTags(
    documentUri: URI,
    cancelToken?: Cancellation.CancellationToken,
  ): Promise<
    | null
    | Array<{
      name: Tag
      color: c4.ColorLiteral
      range: Range
      isSpecification: boolean
    }>
  > {
    const doc = this.langiumDocuments.getDocument(documentUri)
    if (!doc || !doc.likec4ProjectId) {
      return null
    }
    if (doc.state < DocumentState.Linked) {
      logger.debug(`Waiting for document ${doc.uri.path} to be Linked`)
      await this.services.shared.workspace.DocumentBuilder.waitUntil(DocumentState.Linked, doc.uri, cancelToken)
    }
    const projectId = projectIdFrom(doc)
    logger.trace`locate document tags for ${doc.uri.fsPath} in project ${projectId}`
    try {
      const tagSpecs = this.services.likec4.LastSeen.specification(projectId)?.tags
      const styles = this.services.likec4.LastSeen.styles(projectId) ?? LikeC4Styles.DEFAULT

      if (!tagSpecs) {
        logger.trace(
          `No specification or styles found for project ${projectId}, cannot locate tags for document ${doc.uri.fsPath}`,
        )
        return null
      }

      const tags = pipe(
        streamAllContents(doc.parseResult.value),
        ifilter(astNode => ast.isTag(astNode) || ast.isTagRef(astNode)),
        toArray(),
        flatMap(tagRef => {
          let name: c4.Tag | undefined
          let $cstNode: CstNode | undefined
          try {
            if (ast.isTag(tagRef)) {
              name = tagRef.name as c4.Tag
              $cstNode = tagRef.$cstNode
            } else {
              name = tagRef.tag.$refText as c4.Tag
              $cstNode = tagRef.tag.$refNode
            }
            const specification = tagSpecs[name]
            invariant(specification, `Tag ${name} not found in merged specification`)
            invariant($cstNode, `Tag ${name} does not have a $cstNode`)
            return {
              name,
              color: styles.tagColor(specification.color).fill,
              range: $cstNode.range,
              isSpecification: ast.isTag(tagRef),
            }
          } catch (err) {
            logger.warn(`Fail on tag ${name}`, { err })
            return []
          }
        }),
      )
      logger.debug(`Found ${tags.length} tags in document ${doc.uri.path}`)
      return tags
    } catch (e) {
      logger.warn(loggable(e))
      return null
    }
  }

  public locateDynamicViewStep(params: {
    view: c4.ViewId
    astPath: string
    projectId?: c4.ProjectId | undefined
  }): Location | null {
    const project = this.projects.ensureProjectId(params.projectId)
    const { doc, viewAst } = this.locateViewAst(params.view, project) ?? {}
    if (!doc || !viewAst) {
      return this.locateMarkdownViewStep(params.view, params.astPath, project)
    }
    if (!ast.isDynamicView(viewAst) || !viewAst.body) {
      logger.warn(`View ${params.view} is not a dynamic view`)
      return null
    }
    const astPath = this.services.workspace.AstNodeLocator.getAstNodePath(viewAst.body) + params.astPath
    const node = this.services.workspace.AstNodeLocator.getAstNode(doc.parseResult.value, astPath)
    if (!node || !ast.isStepOrSeries(node)) {
      logger.warn(`Failed to locate dynamic view step ${astPath} in view ${params.view}`)
      return null
    }

    let targetNode = node.kind ? findNodeForProperty(node.$cstNode, 'kind') : undefined
    targetNode ??= node.dotKind ? findNodeForProperty(node.$cstNode, 'dotKind') : undefined
    targetNode ??= findNodeForKeyword(node.$cstNode, '->')
    targetNode ??= findNodeForKeyword(node.$cstNode, '<-')
    targetNode ??= findNodeForProperty(node.$cstNode, 'title')
    targetNode ??= findNodeForProperty(node.$cstNode, 'target')
    targetNode ??= node.$cstNode

    if (!targetNode) {
      return null
    }
    return {
      uri: doc.uri.toString(),
      range: {
        start: targetNode.range.start,
        end: targetNode.range.start,
      },
    }
  }

  /**
   * Location of the step heading in the Markdown view (`## [[a]] -> [[b]]: title`)
   */
  private locateMarkdownViewStep(viewId: c4.ViewId, astPath: string, projectId: c4.ProjectId): Location | null {
    const markdown = this.findMarkdownViewSource(viewId, projectId)
    if (!markdown) {
      return null
    }
    const step = markdown.parsed.steps.find(s => s.astPath === astPath)
    if (!step) {
      logger.warn(`Failed to locate step ${astPath} in markdown view ${viewId}`)
      return null
    }
    return this.markdownLocation(markdown, step.headingRange)
  }
}
