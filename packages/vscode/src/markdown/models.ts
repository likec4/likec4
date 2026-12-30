import type { ProjectId } from '@likec4/core/types'
import type { Rpc } from '../useRpc.ts'
import { jsonForScript } from './html.ts'
import { documentDirOf, fromRpcProjects, resolveProject } from './resolveProject.ts'

export type MarkdownRpc = Pick<Rpc, 'fetchProjects' | 'fetchLayoutedModel'>

export type Snapshot =
  | { id: ProjectId; json: string; views: Set<string> }
  | { id?: ProjectId; error: string }

export type DocumentModels = ReadonlyMap<string, Snapshot>

export function pickSnapshots(
  cached: DocumentModels | undefined,
  names: ReadonlySet<string>,
): Map<string, Snapshot> {
  const reused = new Map<string, Snapshot>()
  if (!cached) {
    return reused
  }
  for (const name of names) {
    const existing = cached.get(name)
    if (existing) {
      reused.set(name, existing)
    }
  }
  return reused
}

async function loadModel(rpc: MarkdownRpc, id: ProjectId): Promise<Snapshot> {
  try {
    const { model } = await rpc.fetchLayoutedModel(id)
    if (!model) {
      return { id, error: `Could not load LikeC4 project "${id}".` }
    }
    return { id, json: jsonForScript(model), views: new Set(Object.keys(model.views)) }
  } catch (error) {
    return { id, error: String(error) }
  }
}

/** Resolve implicit and named references together so aliases share a single layout request. */
export async function loadDocument(
  rpc: MarkdownRpc,
  uri: string,
  names: ReadonlySet<string>,
  reused?: DocumentModels,
): Promise<DocumentModels> {
  const result = new Map<string, Snapshot>(reused)
  const pending = [...names].filter(name => !result.has(name))
  if (pending.length === 0) {
    return result
  }
  const models = new Map<ProjectId, Snapshot>()
  for (const existing of reused?.values() ?? []) {
    if (existing.id) {
      models.set(existing.id, existing)
    }
  }
  const projects = fromRpcProjects(await rpc.fetchProjects())
  const dir = documentDirOf(uri)
  for (const name of pending) {
    const resolved = resolveProject(dir, name || undefined, projects)
    if (!resolved.ok) {
      result.set(name, { error: resolved.message })
      continue
    }
    const { id } = resolved.project
    const model = models.get(id) ?? await loadModel(rpc, id)
    models.set(id, model)
    result.set(name, model)
  }
  return result
}
