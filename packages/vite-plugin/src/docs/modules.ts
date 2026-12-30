import type { ProjectId } from '@likec4/core/types'
import type { LikeC4LanguageServices } from '@likec4/language-services'
import type { ProjectData } from '../virtuals/_shared'
import { DocId } from '@likec4/core/types'
import { normalize } from 'pathe'
import { generateCombinedProjects } from '../virtuals/_shared'
import { hardenJsonStringLiteralForEmbeddedScript } from '../virtuals/hardenJsonStringLiteralForEmbeddedScript'
import { renderDoc } from './render-doc'

type Docs = LikeC4LanguageServices['docs']

/**
 * Id of the module of one doc: `likec4:doc/<projectId>/<path>`.
 * The path has no `/`, and nothing that Vite takes for a query, or decodes on the way from the browser (so not `%`)
 */
export function docModuleId(projectId: ProjectId, doc: DocId): string {
  return `likec4:doc/${projectId}/${encodeURIComponent(doc).replaceAll('%', '$')}`
}

/**
 * Splits `<projectId>/<path>` of {@link docModuleId}, `null` if it is something else
 */
export function parseDocPath(value: string): { projectId: ProjectId; doc: DocId } | null {
  const separator = value.lastIndexOf('/')
  if (separator <= 0 || separator === value.length - 1) {
    return null
  }
  try {
    return {
      projectId: value.slice(0, separator) as ProjectId,
      doc: DocId(decodeURIComponent(value.slice(separator + 1).replaceAll('$', '%'))),
    }
  } catch {
    return null
  }
}

/**
 * The data has texts of the user, `</script>` in them must not close the script of a single-file build
 */
const jsLiteral = (data: unknown): string => hardenJsonStringLiteralForEmbeddedScript(JSON.stringify(data))

/**
 * Module with a single atom
 */
const atomModule = (atomName: string, value: string) => `
import { atom } from 'likec4/vite-plugin/internal'

export let ${atomName} = atom(${value})

if (import.meta.hot) {
  import.meta.hot.accept(md => {
    import.meta.hot.data.$update ??= (data) => {
      ${atomName}.set(data)
    }
    const update = md.${atomName}?.get()
    if (update !== undefined) {
      import.meta.hot.data.$update(update)
    } else {
      import.meta.hot.invalidate()
    }
  })
}
`

/**
 * `likec4:docs/<projectId>`: index of the docs. Changes with the model too: links are resolved against it
 */
export async function docsIndexCode(docs: Docs, projectId: ProjectId): Promise<string> {
  return atomModule('$docs', jsLiteral(await docs.list(projectId)))
}

/**
 * `likec4:docs-content/<projectId>`: loaders of the docs, by the index. Each doc is a module of its own,
 * loaded when it is opened. No texts are here
 */
export async function docLoadersCode(docs: Docs, projectId: ProjectId): Promise<string> {
  const index = await docs.list(projectId)
  const loaders = index.docs.map(({ id }) =>
    `  ${jsLiteral(id)}: () => import(${jsLiteral(docModuleId(projectId, id))})`
  )
  return `
import { atom } from 'likec4/vite-plugin/internal'

export let loaders = {
${loaders.join(',\n')}
}

const promises = new Map()
export function loadDoc(id) {
  let promise = promises.get(id)
  if (!promise) {
    promise = Object.hasOwn(loaders, id) ? loaders[id]() : Promise.resolve({ $doc: atom(null) })
    promises.set(id, promise)
    // may be loaded later: the server was away
    promise.catch(() => promises.delete(id))
  }
  return promise
}

if (import.meta.hot) {
  import.meta.hot.accept(md => {
    import.meta.hot.data.$update ??= (update) => {
      for (const id of new Set([...Object.keys(loaders), ...Object.keys(update)])) {
        // added or removed: what was loaded is of the other state
        if (Object.hasOwn(loaders, id) !== Object.hasOwn(update, id)) {
          promises.delete(id)
        }
      }
      loaders = update
    }
    if (md.loaders) {
      import.meta.hot.data.$update(md.loaders)
    } else {
      import.meta.hot.invalidate()
    }
  })
}
`
}

/**
 * `likec4:doc/<projectId>/<path>`: one doc as HTML, `null` if the project has no such doc (anymore).
 *
 * Vite knows the URLs of the images, so the module imports them and puts them into the HTML:
 * ```js
 * import image0 from '/project/docs/a.png?url'
 * export let $doc = atom(withDocImages({ html: '<img src="likec4-doc-image:0">' }, [image0]))
 * ```
 */
export async function docCode(
  docs: Docs,
  project: Pick<ProjectData, 'id' | 'folder'>,
  id: DocId,
  onImage?: (file: string) => void,
): Promise<string> {
  const [index, content] = await Promise.all([docs.list(project.id), docs.content(project.id)])
  const summary = index.docs.find(d => d.id === id)
  const md = content[id]
  if (!summary || md === undefined) {
    return atomModule('$doc', jsLiteral(null))
  }
  const { doc, images } = renderDoc({
    id,
    title: summary.title,
    md,
    docs: new Set(index.docs.map(d => d.id)),
    folder: normalize(project.folder.fsPath),
    onImage,
  })
  if (images.length === 0) {
    return atomModule('$doc', jsLiteral(doc))
  }
  const names = images.map((_, i) => `image${i}`)
  return [
    `import { withDocImages } from 'likec4/vite-plugin/internal'`,
    ...images.map((file, i) => `import ${names[i]} from ${jsLiteral(`${file}?url`)}`),
    atomModule('$doc', `withDocImages(${jsLiteral(doc)}, [${names.join(', ')}])`),
  ].join('\n')
}

export const docsModule = generateCombinedProjects('docs', 'loadDocs')
export const docsContentModule = generateCombinedProjects('docs-content', 'loadDocsContent')
