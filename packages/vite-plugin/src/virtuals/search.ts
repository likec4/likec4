import type { LikeC4Model } from '@likec4/core/model'
import { isLikeC4ViewsFolder } from '@likec4/core/model'
import JSON5 from 'json5'
import { logGenerating } from '../logger'
import { type ProjectVirtualModule, generateCombinedProjects } from './_shared'

export interface ProjectSearchIndexData {
  elements: {
    type: 'element'
    id: LikeC4Model.Element['id']
    name: string
    title: string
    kind: string
    shape: string
    summary: string
    tags: ReadonlyArray<string>
    metadata: LikeC4Model.Element['metadata']
    views: {
      id: LikeC4Model.View['id']
      title: string
      _type: LikeC4Model.View['_type']
    }[]
  }[]
  views: {
    type: 'view'
    id: LikeC4Model.View['id']
    title: string
    folder: string[]
    description: string
    tags: ReadonlyArray<string>
    viewType: LikeC4Model.View['_type']
  }[]
}

export function searchIndexData(model: LikeC4Model.Layouted): ProjectSearchIndexData {
  const elements: ProjectSearchIndexData['elements'] = []
  for (const element of model.elements()) {
    if (element.imported) {
      continue
    }
    elements.push({
      type: 'element',
      id: element.id,
      name: element.name,
      title: element.title,
      kind: element.kind,
      shape: element.shape,
      summary: element.summary.text ?? '',
      tags: element.tags,
      metadata: element.metadata,
      views: [...element.views()].map(view => ({
        id: view.id,
        title: view.titleOrId,
        _type: view._type,
      })),
    })
  }

  const views: ProjectSearchIndexData['views'] = []
  for (const view of model.views()) {
    views.push({
      type: 'view',
      id: view.id,
      title: view.titleOrId,
      folder: [...view.breadcrumbs].filter(isLikeC4ViewsFolder).map(folder => folder.title),
      description: view.description.text ?? '',
      tags: view.tags,
      viewType: view._type,
    })
  }
  return { elements, views }
}

const projectSearchIndexCode = (model: LikeC4Model.Layouted) => `
import { atom } from 'likec4/vite-plugin/internal'

export let $searchIndex = atom(${JSON5.stringify(searchIndexData(model))})

if (import.meta.hot) {
  import.meta.hot.accept(module => {
    import.meta.hot.data.$update ??= update => $searchIndex.set(update)
    const update = module?.$searchIndex?.get()
    if (update) {
      import.meta.hot.data.$update(update)
    } else {
      import.meta.hot.invalidate()
    }
  })
}
`

export const projectSearchIndexModule: ProjectVirtualModule = {
  name: 'search',
  hmr: true,
  async load({ likec4, project }) {
    logGenerating('search', project.id)
    const model = await likec4.layoutedModel(project.id)
    return {
      code: projectSearchIndexCode(model),
      moduleType: 'js',
      moduleSideEffects: false,
    }
  },
}

export const searchIndexModule = generateCombinedProjects('search', 'loadSearchIndex')
