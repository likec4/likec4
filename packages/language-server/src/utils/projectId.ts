import { type ProjectId, invariant } from '@likec4/core'
import { type AstNode, type LangiumDocument, AstUtils, isAstNode } from 'langium'
import { ast, isLikeC4LangiumDocument } from '../ast'
import { logger } from '../logger'
import { ProjectsManager } from '../workspace'

/**
 * The project name of an import, as written in `from '…'`.
 *
 * Undefined while the import is being typed: the grammar requires the name,
 * but the syntax tree recovered from a syntax error may be without it.
 */
export function importedProjectName(node: ast.ImportsFromPoject): string | undefined {
  const project: ast.ImportsFromPoject['project'] | undefined = node.project
  return project?.$refText
}

/**
 * Resolve ProjectId from an AST node, document, or import node.
 * For Imported nodes walks up to ImportsFromPoject; for documents uses likec4ProjectId or default.
 * @param value - AST node, Langium document, or import-related node
 * @returns Resolved project ID (or DefaultProjectId when document has none)
 */
export function projectIdFrom(value: AstNode | LangiumDocument | ast.ImportsFromPoject | ast.Imported): ProjectId {
  if (!isAstNode(value)) {
    if (!isLikeC4LangiumDocument(value) || !value.likec4ProjectId) {
      logger
        .warn`Document ${value.uri.fsPath} does not have a project ID assigned, this may lead to unexpected behavior.`
      return ProjectsManager.DefaultProjectId
    }
    return value.likec4ProjectId
  }
  if (ast.isImported(value)) {
    while (value.$type === 'Imported' && value.$container) {
      value = value.$container
    }
    invariant(ast.isImportsFromPoject(value))
  }
  if (ast.isImportsFromPoject(value)) {
    // Without a name the import is from no project
    return (importedProjectName(value) ?? '') as ProjectId
  }
  const doc = isAstNode(value) ? AstUtils.getDocument(value) : value
  if (!doc.likec4ProjectId) {
    logger.warn`Document ${doc.uri.fsPath} does not have a project ID assigned, this may lead to unexpected behavior.`
    return ProjectsManager.DefaultProjectId
  }
  return doc.likec4ProjectId
}
