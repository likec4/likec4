import type { ast } from '../ast'
import type { LikeC4Services } from '../module'
import { type ValidationCheck, AstUtils } from 'langium'
import { importedProjectName } from '../utils'
import { tryOrLog } from './_shared'

const { getDocument } = AstUtils

export const checkImportsFromPoject = (services: LikeC4Services): ValidationCheck<ast.ImportsFromPoject> => {
  const projects = services.shared.workspace.ProjectsManager
  return tryOrLog((el, accept) => {
    // An unknown name is reported by the linker, the name is a reference
    const name = importedProjectName(el)
    if (!name) {
      // the import is not finished, the syntax error says so
      return
    }
    const consumer = projects.ownerOf(getDocument(el))
    if (consumer.dependency(name) === consumer) {
      accept('error', 'Imported project cannot be the same as the current project', {
        node: el,
        property: 'project',
      })
      return
    }
  })
}

// export const checkImported = (services: LikeC4Services): ValidationCheck<ast.Imported> => {
//   const fqnIndex = services.likec4.FqnIndex
//   const projects = services.shared.workspace.ProjectsManager
//   return tryOrLog((el, accept) => {
//     const doc = getDocument(el)
//     const importFromProject = el.$container.project as ProjectId
//     if (importFromProject === projectId || !projects.all.includes(importFromProject)) {
//       accept('error', 'Invalid import', {
//         node: el,
//       })
//       return
//     }
//     const fqn = fqnIndex.byFqn(importFromProject, el.element.$refText as Fqn).head()
//     if (!fqn) {
//       accept('error', `Imported element not found in project "${importFromProject}"`, {
//         node: el,
//       })
//       return
//     }
//   })
// }
