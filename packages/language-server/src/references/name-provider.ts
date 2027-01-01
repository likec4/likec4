import type { LikeC4Services } from '../module'
import { nonNullable } from '@likec4/core'
import { type AstNode, type CstNode, DefaultNameProvider, GrammarUtils, isNamed } from 'langium'
import { ast } from '../ast'

export class LikeC4NameProvider extends DefaultNameProvider {
  constructor(protected services: LikeC4Services) {
    super()
  }

  public getNameStrict(node: AstNode): string {
    return nonNullable(
      this.getName(node),
      `Failed getName for ${this.services.workspace.AstNodeLocator.getAstNodePath(node)}`,
    )
  }

  override getName(node: AstNode): string | undefined {
    if (ast.isTagRef(node)) {
      // An inline tag declaration: the reference text (with `#`) is the name of the tag
      return node.tag.$refText
    }
    if (isNamed(node)) {
      return node.name
    }
    if (ast.isImported(node)) {
      // The document knows an imported element by its alias, if it has one
      return node.alias ?? node.imported.$refText
    }
    if (ast.isDeployedInstance(node)) {
      return node.target.modelElement.value.$refText
    }
    return undefined
  }

  override getNameNode(node: AstNode): CstNode | undefined {
    if (ast.isTagRef(node)) {
      return node.tag.$refNode
    }
    if (isNamed(node)) {
      return super.getNameNode(node)
    }
    if (ast.isImported(node)) {
      return (node.alias ? GrammarUtils.findNodeForProperty(node.$cstNode, 'alias') : undefined)
        ?? node.imported.$refNode
    }
    if (ast.isDeployedInstance(node)) {
      return node.target.modelElement.value.$refNode
    }
    return undefined
  }
}
