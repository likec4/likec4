import { LikeC4LanguageMetaData } from '../generated/module'
import { isMarkdownViewFile } from '../markdown-views'

/**
 * True if the path has an extension of the LikeC4 DSL (Langium documents)
 */
export function hasLikeC4Ext(path: string) {
  return LikeC4LanguageMetaData.fileExtensions.some((ext) => path !== ext && path.endsWith(ext))
}

/**
 * True if the path is a source of the model:
 * a DSL document ({@link hasLikeC4Ext}), or a Markdown dynamic view (`*.c4.md`, experiment).
 *
 * Markdown views are not Langium documents, they are kept by `LikeC4MarkdownViews`
 */
export function isLikeC4Source(path: string) {
  return hasLikeC4Ext(path) || isMarkdownViewFile(path)
}

const nodeModulesOrRepo = ['node_modules', '.git', '.svn', '.yarn', '.pnpm']
/**
 * Check if the given directory name is a node_modules or repository directory
 */
export function isNodeModulesOrRepo(basename: string) {
  return nodeModulesOrRepo.includes(basename)
}

export function insideNodeModulesOrRepo(path: string) {
  for (const dir of nodeModulesOrRepo) {
    if (path.includes(dir)) {
      return true
    }
  }
  return false
}
