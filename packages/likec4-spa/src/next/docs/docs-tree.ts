import type { DocSummary } from '@likec4/core/types'

/**
 * A folder of docs. Folders that hold nothing but one folder are joined with it
 */
export interface DocsFolder {
  /** Relative to the project */
  readonly path: string
  /** From the folder it is in: `adr`, or `guides/en` for joined ones */
  readonly name: string
  readonly folders: ReadonlyArray<DocsFolder>
  readonly docs: ReadonlyArray<DocSummary>
}

interface Folder extends DocsFolder {
  name: string
  readonly folders: Folder[]
  readonly docs: DocSummary[]
}

const newFolder = (path: string, name: string): Folder => ({ path, name, folders: [], docs: [] })

/** Joins the folders inside, each with the only folder it holds */
function joinFolders(folder: Folder): Folder {
  return {
    ...folder,
    folders: folder.folders.map(child => {
      let joined = child
      while (joined.docs.length === 0 && joined.folders.length === 1) {
        const only = joined.folders[0]!
        joined = { ...only, name: `${joined.name}/${only.name}` }
      }
      return joinFolders(joined)
    }),
  }
}

/**
 * The docs by their folders, in the order they come (by path). The tree starts at the folder all of them are in:
 * the one of a project with a single `docs` folder says nothing.
 */
export function docsTree(docs: ReadonlyArray<DocSummary>): DocsFolder {
  const root = newFolder('', '')
  for (const doc of docs) {
    let folder = root
    for (const name of doc.id.split('/').slice(0, -1)) {
      let next = folder.folders.find(f => f.name === name)
      if (!next) {
        next = newFolder(folder.path === '' ? name : `${folder.path}/${name}`, name)
        folder.folders.push(next)
      }
      folder = next
    }
    folder.docs.push(doc)
  }
  let top = root
  while (top.docs.length === 0 && top.folders.length === 1) {
    top = top.folders[0]!
  }
  return joinFolders(top)
}
