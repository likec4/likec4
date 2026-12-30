import type { ElementModel } from '../../model'
import type { ThemeColor } from '../../styles/types'
import type {
  ComputedProjectEdge,
  ComputedProjectGroupNode,
  ComputedProjectNode,
  ComputedProjectsNode,
  ComputedProjectsView,
  ProjectsOverviewColors,
  ProjectsOverviewExclude,
  ProjectsOverviewGroupBy,
  ProjectsOverviewGroupLevel,
  ProjectsOverviewLegend,
  ProjectsOverviewLegendEntry,
  ProjectsOverviewOptions,
  ProjectsOverviewProject,
  ProjectsOverviewSource,
} from './_types'
import { entries, flatMap, hasAtLeast, isEmpty, keys, map, only, prop, unique } from 'remeda'
import { LikeC4Model } from '../../model/LikeC4Model'
import { RelationshipModel } from '../../model/RelationModel'
import { styleDefaults } from '../../styles/defaults'
import {
  type Any,
  type EdgeId,
  type ImportedProjectMeta,
  type NonEmptyArray,
  type ViewId,
  _stage,
  _type,
  GlobalFqn,
  NodeId,
  preferSummary,
  ProjectId,
} from '../../types'
import { invariant, nonNullable, stringHash } from '../../utils'
import { DefaultMap } from '../../utils/mnemonist'
import { linkNodesWithEdges } from '../utils/link-nodes-with-edges'
import { topologicalSort } from '../utils/topological-sort'

const keysCount = (object: Record<string, unknown>): number => keys(object).length

const nodeId = (projectId: ProjectId): NodeId => stringHash(projectId) as unknown as NodeId

/**
 * Encodes every segment as a JSON string, so distinct grouping paths give distinct ids.
 * JSON escapes lone surrogates, which `encodeURIComponent` would reject.
 * The `group:` prefix keeps the ids apart from project ids, which are base-36 hashes.
 */
const groupId = (segments: readonly string[]): NodeId =>
  `group:${segments.map(segment => encodeURIComponent(JSON.stringify(segment))).join('/')}` as unknown as NodeId

/**
 * Synthetic project id of an external project node: `<importName>@<importedBy>`.
 * Workspace project ids can't contain `@`, so it never collides with them.
 */
const externalProjectId = (importedBy: ProjectId, importName: ProjectId): ProjectId =>
  ProjectId(`${importName}@${importedBy}`)

/**
 * Computes an overview of projects and their relationships
 *
 * Imports are resolved using the import metadata of the model ({@link LikeC4Model.findImportedProject}):
 * - import of a workspace project (possibly under another name) is linked to the node of that project
 * - import of an external project (any other source) gets its own node,
 *   one per importing project and import name.
 *   It is hidden together with the importing project, and it is not grouped or colored by options,
 *   as external projects have no workspace metadata
 * - import without metadata is linked to the workspace project with the same id as the import name
 */
export function computeProjectsView(
  likec4models: NonEmptyArray<LikeC4Model>,
  options?: ProjectsOverviewOptions,
): ComputedProjectsView {
  validateProjectsOverviewOptions(options)
  const projectsById = new Map<ProjectId, ProjectsOverviewProject>(
    likec4models.map(model => [ProjectId(model.projectId), toOverviewProject(model)]),
  )
  const excludedProjects = new Set<ProjectId>(
    likec4models
      .map(model => ProjectId(model.projectId))
      .filter(projectId => isExcludedProject(projectsById.get(projectId)!, options?.exclude)),
  )
  const shownModels = likec4models.filter(model => !excludedProjects.has(ProjectId(model.projectId)))
  const nodesMap = buildNodesForEachModel(shownModels, projectsById, options)

  const key = (from: string, to: string): string => `${from}->${to}`
  const relationships = new DefaultMap<string, {
    from: ProjectId
    to: ProjectId
    relationships: Set<RelationshipModel>
  }>((key: string) => {
    const [from, to] = key.split('->')
    return {
      from: from as ProjectId,
      to: to as ProjectId,
      relationships: new Set(),
    }
  })
  const relationshipsFromTo = (from: string, to: string): Set<RelationshipModel> =>
    relationships.get(key(from, to)).relationships

  /**
   * Resolves the project id of the node, that represents the project imported by the model under `importName`.
   * Creates a node for an external project, if needed.
   */
  const resolveImportedProject = (model: LikeC4Model, importName: ProjectId): ProjectId => {
    const meta = model.findImportedProject(importName)
    if (!meta) {
      return importName
    }
    switch (true) {
      case meta.source.kind === 'workspace': {
        return meta.source.projectId
      }
      default: {
        const importedBy = ProjectId(model.projectId)
        const projectId = externalProjectId(importedBy, importName)
        const id = nodeId(projectId)
        if (!nodesMap.has(id)) {
          nodesMap.set(id, externalProjectNode({ projectId, importedBy, importName, meta, model }))
        }
        return projectId
      }
    }
  }

  const processImportedElement = (model: LikeC4Model, projectId: ProjectId, importedElement: ElementModel) => {
    invariant(importedElement.projectId !== model.projectId, 'Imported element must have a different project id')

    // Incoming relationships to imported element
    const incoming = relationshipsFromTo(model.projectId, projectId)
    for (const rel of importedElement.incoming('direct')) {
      if (rel.source.projectId === model.projectId) {
        incoming.add(rel)
      }
    }

    // At the moment (v1.46) there is no outgoing relationships from imported elements to models
    // But we still compute them for future-proofing
    const outgoing = relationshipsFromTo(projectId, model.projectId)
    for (const rel of importedElement.outgoing('direct')) {
      if (rel.target.projectId === model.projectId) {
        outgoing.add(rel)
      }
    }
  }

  // Compute relationships between projects based on imports
  for (const model of shownModels) {
    if (isEmpty(model.$data.imports)) {
      continue
    }

    for (const [importName, imported] of entries(model.$data.imports)) {
      // Resolve first: an import of an external project creates its node
      const projectId = resolveImportedProject(model, importName)
      // Metadata points back at the importing project: no self-edge
      if (projectId === model.projectId || excludedProjects.has(projectId)) {
        continue
      }
      for (const importedElement of imported) {
        const fqn = GlobalFqn(importName, importedElement.id)
        processImportedElement(
          model,
          projectId,
          nonNullable(
            model.findElement(fqn),
            `Element ${importedElement.id} from project ${importName} not found in model ${model.projectId}`,
          ),
        )
      }
    }
  }

  // Convert set of relationships to edge
  const edges = Array.from(relationships.entries())
    .filter((entry) => entry[1].relationships.size > 0)
    .map(([key, { from, to, relationships: relationshipsSet }]): ComputedProjectEdge => {
      const relationships = [...relationshipsSet]
      invariant(hasAtLeast(relationships, 1), 'Relationships set must have at least one relationship')

      const edge: ComputedProjectEdge = {
        id: stringHash(key) as unknown as EdgeId,
        source: nodeId(from),
        target: nodeId(to),
        projectId: from,
        relations: map(relationships, prop('id')),
        label: null,
        color: 'gray',
        parent: null,
        line: 'solid',
        tags: unique(flatMap(relationships, prop('tags'))),
      }

      const onlyOne = only(relationships)
      if (onlyOne) {
        edge.label = onlyOne.title
        edge.description = preferSummary(onlyOne.$relationship) ?? null
        edge.technology = onlyOne.technology
        edge.color = onlyOne.color
        edge.line = onlyOne.line
        if (onlyOne.kind) {
          edge.kind = onlyOne.kind
        }
        if (onlyOne.$relationship.navigateTo) {
          edge.navigateTo = onlyOne.$relationship.navigateTo
        }
      }

      return edge
    })

  linkNodesWithEdges(nodesMap, edges)

  const sorted = topologicalSort({
    nodes: nodesMap,
    edges,
  })
  const nodes = options?.groupBy
    ? groupProjects(sorted.nodes, projectsById, options.groupBy, options.order)
    : sorted.nodes

  return {
    id: 'projects-view' as ViewId,
    [_type]: 'projects',
    [_stage]: 'computed',
    title: 'Projects',
    description: {
      txt: 'Overview of all projects and their relationships',
    },
    autoLayout: {
      direction: 'TB',
    },
    ...(options?.routing === 'ortho' ? { routing: 'ortho' as const } : {}),
    ...(hasOrder(options?.order) ? { layers: topLevelGroupIds(nodes) } : {}),
    ...(options?.colorBy ? { legend: colorLegend(options.colorBy, nodes, projectsById) } : {}),
    nodes,
    edges: sorted.edges,
  }
}

function toOverviewProject(model: LikeC4Model): ProjectsOverviewProject {
  return {
    id: model.projectId,
    title: model.project.title ?? model.projectId,
    metadata: model.project.metadata,
  }
}

/**
 * Rejects option combinations that cannot produce a frame layout.
 */
function validateProjectsOverviewOptions(options: ProjectsOverviewOptions | undefined): void {
  if (options?.order !== undefined && options.groupBy === undefined) {
    throw new Error('projectsOverview.order needs groupBy')
  }
  if (Array.isArray(options?.order)) {
    const duplicate = firstDuplicate(options.order)
    if (duplicate !== null) {
      throw new Error(`projectsOverview.order value "${duplicate}" is repeated`)
    }
  }
  const repeated = repeatedGroupKey(options?.groupBy)
  if (repeated !== null) {
    throw new Error(`projectsOverview.groupBy key "${repeated}" is repeated`)
  }
}

function repeatedGroupKey(groupBy: ProjectsOverviewGroupBy | undefined): string | null {
  const seen = new Set<string>()
  let current = groupBy === undefined ? undefined : asLevel(groupBy)
  while (current) {
    if (typeof current.by === 'string') {
      if (seen.has(current.by)) {
        return current.by
      }
      seen.add(current.by)
    }
    current = current.thenBy === undefined ? undefined : asLevel(current.thenBy)
  }
  return null
}

function firstDuplicate(values: readonly string[]): string | null {
  const seen = new Set<string>()
  for (const value of values) {
    if (seen.has(value)) {
      return value
    }
    seen.add(value)
  }
  return null
}

/**
 * A source alone is a level without colors or nested frames.
 */
export function asLevel(groupBy: ProjectsOverviewGroupBy): ProjectsOverviewGroupLevel {
  return typeof groupBy === 'object' ? groupBy : { by: groupBy }
}

function hasOrder(order: ProjectsOverviewOptions['order']): boolean {
  return typeof order === 'function' || (order !== undefined && order.length > 0)
}

function colorLegend(
  colorBy: NonNullable<ProjectsOverviewOptions['colorBy']>,
  nodes: ReadonlyArray<ComputedProjectsNode>,
  projectsById: ReadonlyMap<ProjectId, ProjectsOverviewProject>,
): ProjectsOverviewLegend {
  const counts = new Map<string, number>()
  for (const node of nodes) {
    if (node.kind !== '@project') {
      continue
    }
    const value = projectsOverviewValue(projectsById.get(node.projectId), colorBy.by)
    if (value !== null) {
      counts.set(value, (counts.get(value) ?? 0) + 1)
    }
  }
  const entries = [...counts.keys()].sort(compareText).map((value): ProjectsOverviewLegendEntry => ({
    value,
    color: mappedColor(colorBy.colors, value) ?? 'primary',
    count: counts.get(value)!,
  }))
  return { colorBy: { title: colorBy.title ?? defaultLegendTitle(colorBy.by), entries } }
}

function defaultLegendTitle(by: ProjectsOverviewSource): string {
  return typeof by === 'string' ? by : ''
}

function isExcludedProject(
  project: ProjectsOverviewProject,
  exclude: ProjectsOverviewExclude | undefined,
): boolean {
  if (exclude === undefined) {
    return false
  }
  if (typeof exclude === 'function') {
    return exclude(project)
  }
  const value = projectsOverviewValue(project, exclude.by)
  return value !== null && exclude.values.includes(value)
}

function buildNodesForEachModel(
  likec4models: ReadonlyArray<LikeC4Model<Any>>,
  projectsById: ReadonlyMap<ProjectId, ProjectsOverviewProject>,
  options: ProjectsOverviewOptions | undefined,
): Map<NodeId, ComputedProjectNode> {
  const nodesMap = new Map<NodeId, ComputedProjectNode>()
  for (const model of likec4models) {
    const projectId = ProjectId(model.projectId)
    const metrics = {
      elements: keysCount(model.$data.elements),
      relationships: keysCount(model.$data.relations),
      views: keysCount(model.$data.views),
    }
    const node: ComputedProjectNode = {
      id: nodeId(projectId),
      kind: '@project',
      parent: null,
      projectId,
      title: model.project.title ?? model.project.id,
      description: {
        txt: [
          `Elements: ${metrics.elements}`,
          `Relationships: ${metrics.relationships}`,
          `Views: ${metrics.views}`,
        ].join('\n'),
      },
      shape: 'rectangle',
      children: [],
      inEdges: [],
      outEdges: [],
      color: projectColor(projectsById.get(projectId), options),
      level: 0,
      style: {},
      tags: [],
      metrics,
    }
    nodesMap.set(node.id, node)
  }
  return nodesMap
}
function externalProjectNode({ projectId, importedBy, importName, meta, model }: {
  projectId: ProjectId
  importedBy: ProjectId
  importName: ProjectId
  meta: ImportedProjectMeta
  model: LikeC4Model<Any>
}): ComputedProjectNode {
  const description = [
    `External project, imported by ${model.project.title ?? importedBy} as "${importName}"`,
  ]
  switch (meta.source.kind) {
    case 'local': {
      description.push(`Source: ${meta.source.path}`)
      break
    }
  }
  return {
    id: nodeId(projectId),
    kind: '@project',
    parent: null,
    projectId,
    title: meta.name || importName,
    description: {
      txt: description.join('\n'),
    },
    shape: 'rectangle',
    children: [],
    inEdges: [],
    outEdges: [],
    color: 'muted',
    level: 0,
    style: {},
    tags: [],
    external: {
      importedBy,
      importName,
      source: meta.source,
    },
  }
}

/**
 * Reads a value of a project. A key reads the project metadata. A function receives the project.
 * Strings are trimmed. Numbers and booleans become their text. Other values are ignored.
 */
export function projectsOverviewValue(
  project: ProjectsOverviewProject | undefined,
  source: ProjectsOverviewSource,
): string | null {
  if (project === undefined) {
    return null
  }
  const raw = typeof source === 'function'
    ? source(project)
    : project.metadata !== undefined && Object.hasOwn(project.metadata, source)
    ? project.metadata[source]
    : undefined
  return textValue(raw)
}

function textValue(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim()
    return trimmed.length > 0 ? trimmed : null
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value)
  }
  if (typeof value === 'boolean') {
    return String(value)
  }
  return null
}

function projectColor(
  project: ProjectsOverviewProject | undefined,
  options: ProjectsOverviewOptions | undefined,
): ThemeColor {
  const colorBy = options?.colorBy
  if (!colorBy) {
    return 'primary'
  }
  const value = projectsOverviewValue(project, colorBy.by)
  if (value === null) {
    return 'primary'
  }
  return mappedColor(colorBy.colors, value) ?? 'primary'
}

function mappedColor(
  colors: ProjectsOverviewColors | undefined,
  value: string,
): ThemeColor | undefined {
  if (colors === undefined) {
    return undefined
  }
  if (typeof colors === 'function') {
    return colors(value) ?? undefined
  }
  return Object.hasOwn(colors, value) ? colors[value] : undefined
}

function topLevelGroupIds(nodes: ReadonlyArray<ComputedProjectsNode>): NodeId[] {
  return nodes.filter(node => node.kind === '@group' && node.parent === null).map(node => node.id)
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0
}

/** Ranks listed values by their position. Unlisted values share one rank and sort alphabetically. */
function compareByOrder(order: readonly string[]): (a: string, b: string) => number {
  const ranks = new Map(order.map((value, index) => [value, index] as const))
  const rankOf = (value: string) => ranks.get(value) ?? order.length
  return (a, b) => rankOf(a) - rankOf(b) || compareText(a, b)
}

export function compareTopLevel(order: ProjectsOverviewOptions['order']): (a: string, b: string) => number {
  if (typeof order === 'function') {
    return order
  }
  return compareByOrder(order ?? [])
}

function groupProjects(
  projects: ReadonlyArray<ComputedProjectNode>,
  projectsById: ReadonlyMap<ProjectId, ProjectsOverviewProject>,
  groupBy: ProjectsOverviewGroupBy,
  order: ProjectsOverviewOptions['order'],
): ComputedProjectsNode[] {
  const projectNodes = projects.filter((node): node is ComputedProjectNode => node.kind === '@project')
  const groups: ComputedProjectGroupNode[] = []

  const visit = (
    members: readonly ComputedProjectNode[],
    groupLevel: ProjectsOverviewGroupBy | undefined,
    parentId: NodeId | null,
    parentLevel: number,
    path: readonly string[],
    seen: ReadonlySet<ProjectsOverviewSource>,
  ) => {
    for (const member of members) {
      member.parent = parentId
      member.level = parentLevel
    }
    if (groupLevel === undefined) {
      return
    }
    const level = asLevel(groupLevel)
    if (seen.has(level.by)) {
      return
    }
    const nextSeen = new Set(seen)
    nextSeen.add(level.by)
    const sourceName = typeof level.by === 'string' ? level.by : `#${parentLevel}`
    const buckets = new Map<string, ComputedProjectNode[]>()
    for (const member of members) {
      const value = projectsOverviewValue(projectsById.get(member.projectId), level.by)
      if (value === null) {
        continue
      }
      const bucket = buckets.get(value)
      if (bucket) {
        bucket.push(member)
      } else {
        buckets.set(value, [member])
      }
    }
    const compareValues = parentId === null ? compareTopLevel(order) : compareText
    for (const value of [...buckets.keys()].sort(compareValues)) {
      const bucket = buckets.get(value)!
      const id = groupId([...path, sourceName, value])
      const group: ComputedProjectGroupNode = {
        id,
        kind: '@group',
        parent: parentId,
        title: value,
        description: null,
        shape: 'rectangle',
        color: mappedColor(level.colors, value) ?? 'gray',
        children: [],
        inEdges: [],
        outEdges: [],
        level: parentLevel,
        depth: 0,
        style: {
          border: styleDefaults.group.border,
          opacity: styleDefaults.group.opacity,
        },
        tags: [],
      }
      groups.push(group)
      visit(bucket, level.thenBy, id, parentLevel + 1, [...path, sourceName, value], nextSeen)
      group.children = [
        ...groups.filter(child => child.parent === id).map(child => child.id),
        ...bucket.filter(member => member.parent === id).map(member => member.id),
      ]
    }
  }

  visit(projectNodes, groupBy, null, 0, [], new Set())
  const byId = new Map<NodeId, ComputedProjectsNode>([
    ...projectNodes.map(node => [node.id, node] as const),
    ...groups.map(node => [node.id, node] as const),
  ])
  const depthOf = (id: NodeId): number => {
    const node = byId.get(id)
    if (!node || node.children.length === 0) {
      return 0
    }
    const depth = 1 + Math.max(...node.children.map(depthOf))
    node.depth = depth
    return depth
  }
  for (const group of groups) {
    if (group.parent === null) {
      depthOf(group.id)
    }
  }
  return flattenProjects(null, projectNodes, groups)
}

function flattenProjects(
  parentId: NodeId | null,
  projects: readonly ComputedProjectNode[],
  groups: readonly ComputedProjectGroupNode[],
): ComputedProjectsNode[] {
  const childGroups = groups.filter(group => group.parent === parentId)
  const childProjects = projects.filter(project => project.parent === parentId)
  return [
    ...childGroups.flatMap(group => [group, ...flattenProjects(group.id, projects, groups)]),
    ...childProjects,
  ]
}
