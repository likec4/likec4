import type { AstNodeDescription, LinkingError, ReferenceInfo } from 'langium'
import { DefaultLinker } from 'langium'
import { ast } from '../ast'

export class LikeC4Linker extends DefaultLinker {
  protected override createLinkingError(refInfo: ReferenceInfo, targetDescription?: AstNodeDescription): LinkingError {
    const error = super.createLinkingError(refInfo, targetDescription)
    // The project name of an import is a reference to what the projects declare, said in the words of the user
    if (ast.isImportsFromPoject(refInfo.container) && refInfo.property === 'project') {
      return { ...error, message: 'Imported project not found' }
    }
    return error
  }
}
