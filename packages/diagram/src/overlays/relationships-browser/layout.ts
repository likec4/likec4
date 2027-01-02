import type { ElementModel, LikeC4ViewModel, RelationshipModel } from '@likec4/core/model'
import type {
  DiagramEdge,
  DiagramNode,
  DiagramView,
  EdgeId,
  ElementKind,
  Fqn,
  IconUrl,
  MarkdownOrString,
  NodeId,
  NonEmptyArray,
  Point,
  ViewId,
} from '@likec4/core/types'
import type { RelationshipsBrowserTypes } from './_types'
import dagre, { type EdgeConfig, type GraphLabel } from '@dagrejs/dagre'
import {
  type RelationshipsViewData,
  computeRelationshipsView,
  treeFromElements,
} from '@likec4/core/compute-view'
import { exact, preferSummary } from '@likec4/core/types'
import {
  DefaultMap,
  ifind,
  invariant,
  nonNullable,
  toArray,
} from '@likec4/core/utils'
import { useEffect, useMemo } from 'react'
import {
  concat,
  filter,
  forEachObj,
  groupBy,
  isNumber,
  map,
  mapToObj,
  omit,
  only,
  pipe,
  prop,
  reduce,
  sortBy,
  tap,
  unique,
} from 'remeda'
import { useEnabledFeatures } from '../../context/DiagramFeatures'
import { useEdgeLabelFontLoader } from '../../hooks/useEdgeLabelFontLoader'
import { useLikeC4Model } from '../../hooks/useLikeC4Model'
import { type MeasuredEdgeLabel, measureEdgeLabel } from '../../utils/measure-edge-label'
import { columnLayout } from './column-layout'

/**
 * All constants related to the layout
 */
const Sizes = {
  dagre: {
    ranksep: 60,
    nodesep: 35,
    edgesep: 25,
  } satisfies GraphLabel,
  edgeLabel: {
    width: 140,
    height: 10,
    minlen: 1,
    weight: 1,
    labelpos: 'c',
  } satisfies EdgeConfig,

  emptyNodeOffset: 120,

  nodeWidth: 330,
  nodeHeight: 180,

  // Spacer between elements in a compound node
  // 0 means no spacer
  spacerHeight: 0,

  compound: {
    labelHeight: 2,
    paddingTop: 50,
    paddingBottom: 32,
  },
}

/**
 * Dagre is too slow for graphs with more edges, they use the column layout
 */
const DagreMaxEdges = 200
type NodeData = {
  column: RelationshipsBrowserTypes.Column
  portId: string
  element: ElementModel | null
  isCompound: boolean
  inPorts: string[]
  outPorts: string[]
}
function createGraph() {
  const g = new dagre.graphlib.Graph<NodeData>({
    directed: true,
    compound: true,
    multigraph: true,
  })
  g.setGraph({
    ...Sizes.dagre,
    rankdir: 'LR',
  })
  g.setDefaultEdgeLabel(() => ({ ...Sizes.edgeLabel }))
  g.setDefaultNodeLabel(() => ({}))

  return g
}
type G = ReturnType<typeof createGraph>

const PortSuffix = '-port'

function createNodes(
  column: RelationshipsBrowserTypes.Column,
  elements: ReadonlySet<ElementModel>,
  g: G,
) {
  const graphNodes = new DefaultMap<Fqn, { id: string; portId: string }>(key => ({
    id: `${column}-${key}`,
    portId: `${column}-${key}`,
  }))
  const tree = treeFromElements(elements)
  for (const element of tree.sorted) {
    const isCompound = tree.children(element).length > 0
    const fqn = element.id
    const id = `${column}-${fqn}`
    const portId = isCompound ? `${id}${PortSuffix}` : id
    graphNodes.set(fqn, {
      id,
      portId,
    })
    g.setNode(id, {
      column,
      element,
      isCompound,
      portId,
      inPorts: [],
      outPorts: [],
      width: Sizes.nodeWidth,
      height: Sizes.nodeHeight,
    })

    if (isCompound) {
      g.setNode(portId, {
        element,
        portId,
        isCompound,
        inPorts: [],
        outPorts: [],
        width: Sizes.nodeWidth - Sizes.dagre.ranksep,
        height: Sizes.compound.labelHeight,
      })
      g.setParent(portId, id)
      // g.node(id).padding = 60
    }

    const parent = tree.parent(element)
    if (parent) {
      g.setParent(id, `${column}-${parent.id}`)
    }
  }
  return {
    ...tree,
    byId: (id: string) => {
      const element = tree.byId(id)
      const graph = graphNodes.get(element.id)
      return {
        element,
        graph,
      }
    },
    graphNodes,
  }
}

/**
 * Apply dagre layout to the graph
 * And return a function to get node bounds for xyflow
 */
function applyDagreLayout(g: G) {
  dagre.layout(g, {
    // disableOptimalOrderHeuristic: true,
  })
  return graphBounds(g)
}

function graphBounds(g: G) {
  return (nodeId: string) => {
    const node = g.node(nodeId)
    const { x, y, width, height } = node
    return {
      position: {
        x: x - Math.round(width / 2),
        y: y - Math.round(height / 2),
      },
      width,
      height,
    }
  }
}

/**
 * Same contract as {@link applyDagreLayout}: writes positions to the graph,
 * and returns a function to get node bounds for xyflow
 */
function applyColumnLayout(g: G) {
  const isPort = (id: string) => id.endsWith(PortSuffix)
  const ownerOf = (id: string) => isPort(id) ? nonNullable(g.parent(id) as string | undefined) : id
  const edges = g.edges()
  const edgeId = (index: number) => `${index}`
  const layout = columnLayout(
    g.nodes().filter(id => !isPort(id)).map(id => ({
      id,
      column: g.node(id).column,
      parent: (g.parent(id) as string | undefined) ?? null,
      height: g.node(id).height,
    })),
    edges.map((e, i) => {
      const label = g.edge(e)
      return {
        id: edgeId(i),
        source: ownerOf(e.v),
        target: ownerOf(e.w),
        label: { width: Number(label['width'] ?? 0), height: Number(label['height'] ?? 0) },
      }
    }),
    {
      nodeWidth: Sizes.nodeWidth,
      nodeGap: Sizes.dagre.nodesep,
      labelGap: Sizes.dagre.edgesep / 2,
      paddingX: Sizes.dagre.ranksep / 2,
      paddingTop: Sizes.compound.paddingTop,
      paddingBottom: Sizes.compound.paddingBottom,
      columnGap: 800 + 2 * Sizes.dagre.ranksep,
      maxColumnGap: 3200,
    },
  )
  for (const [id, { x, y, width, height }] of layout.nodes) {
    // Dagre positions are centres
    Object.assign(g.node(id), { x: x + width / 2, y: y + height / 2, width, height })
  }
  edges.forEach((e, i) => {
    const label = nonNullable(layout.labels.get(edgeId(i)))
    const source = nonNullable(layout.nodes.get(ownerOf(e.v)))
    const target = nonNullable(layout.nodes.get(ownerOf(e.w)))
    const center = { x: label.x + label.width / 2, y: label.y + label.height / 2 }
    Object.assign(g.edge(e), {
      ...center,
      points: [
        { x: source.x + source.width, y: source.y + source.height / 2 },
        center,
        { x: target.x, y: target.y + target.height / 2 },
      ],
    })
  })
  Object.assign(g.graph(), { width: layout.width, height: layout.height })
  return graphBounds(g)
}

export type LayoutRelationshipsViewResult = {
  subject: Fqn
  /**
   * The graph has too many edges to render and animate all of them
   */
  isLarge: boolean
  subjectExistsInScope: boolean
  nodes: LayoutRelationshipsViewResult.Node[]
  edges: LayoutRelationshipsViewResult.Edge[]
  bounds: DiagramView['bounds']
}

export namespace LayoutRelationshipsViewResult {
  export const Empty = '@empty' as ElementKind

  export type Node = Omit<DiagramNode, 'deploymentRef' | 'description' | 'inEdges' | 'outEdges'> & {
    description: MarkdownOrString | null
    column: RelationshipsBrowserTypes.Column
    ports: RelationshipsBrowserTypes.Ports
    existsInCurrentView: boolean
  }
  export type Edge = Omit<DiagramEdge, 'description'> & {
    sourceFqn: Fqn
    targetFqn: Fqn
    sourceHandle: string
    targetHandle: string
    existsInCurrentView: boolean
    // column: RelationshipsBrowserTypes.Column
  }
}

export type LayoutRelationshipsViewOptions = {
  /**
   * Whether edge labels have navigate button
   */
  withNavigateButtons?: boolean
}

export function layoutRelationshipsView(
  data: RelationshipsViewData,
  scope: LikeC4ViewModel | null,
  { withNavigateButtons = false }: LayoutRelationshipsViewOptions = {},
): Omit<LayoutRelationshipsViewResult, 'subject'> {
  const g = createGraph()

  const incomers = createNodes('incomers', data.incomers, g),
    subjects = createNodes('subjects', data.subjects, g),
    outgoers = createNodes('outgoers', data.outgoers, g)

  const edges = [] as Array<{
    name: string
    source: string // node id
    target: string // node id
    sourceFqn: Fqn
    targetFqn: Fqn
    sourceHandle: string
    targetHandle: string
    relations: RelationshipModel[]
    label: MeasuredEdgeLabel
    navigateTo: ViewId | null
  }>

  pipe(
    concat(
      pipe(
        toArray(data.incoming),
        map(r => ({
          id: r.source.id,
          sourceFqn: r.source.id,
          targetFqn: r.target.id,
          source: incomers.byId(r.source.id).graph,
          target: subjects.byId(r.target.id).graph,
          relation: r,
        })),
      ),
      pipe(
        toArray(data.outgoing),
        map(r => ({
          id: r.target.id,
          sourceFqn: r.source.id,
          targetFqn: r.target.id,
          source: subjects.byId(r.source.id).graph,
          target: outgoers.byId(r.target.id).graph,
          relation: r,
        })),
      ),
    ),
    map(r => ({
      ...r,
      expr: `${r.source.id}->${r.target.id}`,
    })),
    // Group if same source and target
    groupBy(prop('expr')),
    forEachObj((grouped) => {
      const source = grouped[0].source
      const target = grouped[0].target
      const name = grouped[0].expr

      g.node(source.id).outPorts.push(target.id)
      g.node(target.id).inPorts.push(source.id)

      const relations = map(grouped, prop('relation'))
      const onlyRelation = only(relations)
      const navigateTo = only(unique(relations.flatMap(r => r.navigateTo?.id ? r.navigateTo.id : []))) ?? null
      // Reserve the size of the rendered label, dagre places it between the ranks
      const label = measureEdgeLabel({
        label: relations.length > 1 ? `${relations.length} relationships` : onlyRelation?.title ?? 'untitled',
        withActionButton: withNavigateButtons && !!navigateTo,
      })

      g.setEdge(source.portId, target.portId, {
        ...Sizes.edgeLabel,
        width: label.width,
        height: label.height,
      }, name)
      edges.push({
        name,
        sourceFqn: grouped[0].sourceFqn,
        targetFqn: grouped[0].targetFqn,
        source: source.id,
        sourceHandle: source.id + '_out' + (g.node(source.id).outPorts.length - 1),
        target: target.id,
        targetHandle: target.id + '_in' + (g.node(target.id).inPorts.length - 1),
        relations,
        label,
        navigateTo,
      })
    }),
  )

  // Grow nodes with more than 2 ports
  for (const subjectNode of subjects.graphNodes.values()) {
    const nodeId = subjectNode.id
    const node = g.node(nodeId)
    if (node.isCompound) {
      continue
    }
    const edgeCount = Math.max(g.inEdges(nodeId)?.length ?? 0, g.outEdges(nodeId)?.length ?? 0)
    if (edgeCount > 2) {
      node.height = node.height + (edgeCount - 3) * 14
    }
  }

  const nodeIds = [
    ...incomers.graphNodes.values(),
    ...subjects.graphNodes.values(),
    ...outgoers.graphNodes.values(),
  ]

  if (incomers.graphNodes.size == 0) {
    const id = 'incomers-empty'
    g.setNode(id, {
      column: 'incomers',
      element: null,
      isCompound: false,
      portId: id,
      inPorts: [],
      outPorts: [],
      width: Sizes.nodeWidth,
      height: Sizes.nodeHeight,
    })
    for (const subjectNode of subjects.graphNodes.values()) {
      g.setEdge(id, subjectNode.portId)
    }
    nodeIds.push({
      id,
      portId: id,
    })
  }
  if (outgoers.graphNodes.size == 0) {
    const id = 'outgoers-empty'
    g.setNode(id, {
      column: 'outgoers',
      element: null,
      isCompound: false,
      portId: id,
      inPorts: [],
      outPorts: [],
      width: Sizes.nodeWidth,
      height: Sizes.nodeHeight,
    })
    for (const subjectNode of subjects.graphNodes.values()) {
      g.setEdge(subjectNode.portId, id)
    }
    nodeIds.push({
      id,
      portId: id,
    })
  }

  const edgeCount = g.edgeCount()
  const isLarge = edgeCount > DagreMaxEdges
  if (edgeCount > 10 && !isLarge) {
    // More space between columns for many edges
    const minWidth = edgeCount > 25 ? 800 : 400
    for (const edge of g.edges()) {
      const config = g.edge(edge)
      const width: unknown = config['width']
      g.setEdge(edge, {
        ...config,
        width: Math.max(isNumber(width) ? width : 0, minWidth),
      })
    }
  }

  const dagreBounds = isLarge ? applyColumnLayout(g) : applyDagreLayout(g)

  // Calculate bounds for all nodes except compounds
  // We shrink compounds to fit their children
  const _calculatedNodeBounds = pipe(
    nodeIds,
    // Compound nodes have different portId
    filter(n => n.id === n.portId),
    mapToObj(n => [n.id, dagreBounds(n.id)]),
  )

  function nodeBounds(nodeId: string): ReturnType<typeof dagreBounds> {
    return _calculatedNodeBounds[nodeId] ??= pipe(
      g.children(nodeId) as string[] | undefined ?? [],
      filter(id => !id.endsWith(PortSuffix)),
      map(id => nodeBounds(id)),
      tap(bounds => {
        invariant(bounds.length > 0, `Node ${nodeId} has no nested nodes`)
      }),
      reduce((acc, bounds) => {
        return {
          minY: Math.min(acc.minY, bounds.position.y),
          maxY: Math.max(acc.maxY, bounds.position.y + bounds.height),
        }
      }, { minY: Infinity, maxY: -Infinity }),
      ({ minY, maxY }) => {
        const {
          position: { x },
          width,
        } = dagreBounds(nodeId)
        minY = minY - Sizes.compound.paddingTop
        maxY = maxY + Sizes.compound.paddingBottom

        return {
          position: {
            x,
            y: minY,
          },
          width,
          height: maxY - minY,
        }
      },
    )
  }

  function nodeLevel(nodeId: string): number {
    const parent = g.parent(nodeId)
    if (parent) {
      return nodeLevel(parent) + 1
    }
    return 0
  }
  function nodeDepth(nodeId: string): number {
    const children = g.children(nodeId) as string[] | undefined ?? []
    if (children.length === 0) {
      return 0
    }
    return 1 + Math.max(...children.map(nodeDepth))
  }

  // Sort ports in subject vertically
  const sortedPorts = (nodeId: string, type: 'in' | 'out', ports: string[]) => {
    return pipe(
      ports,
      map((port, index) => {
        return {
          port: nodeId + '_' + type + index,
          topY: nodeBounds(port).position.y,
        }
      }),
      sortBy(prop('topY')),
      map(prop('port')),
    )
  }
  // In case we got negative positions
  let minX = 0
  let minY = 0

  const [subject] = [...subjects.root]
  invariant(subject, 'Subjects should not be empty')
  let subjectBounds = nodeBounds(subjects.graphNodes.get(subject.id).id)

  const nodes = nodeIds.map(({ id }): LayoutRelationshipsViewResult.Node => {
    const { element, inPorts, outPorts, column } = g.node(id)
    let { position, width, height } = nodeBounds(id)

    if (!element) {
      height = Math.min(subjectBounds.height, 300)
      position.y = subjectBounds.position.y + subjectBounds.height / 2 - height / 2
      if (column === 'incomers') {
        width = subjectBounds.position.x - Sizes.emptyNodeOffset - position.x
      } else {
        const rightX = position.x + width!
        position.x = subjectBounds.position.x + subjectBounds.width + Sizes.emptyNodeOffset
        width = rightX - position.x
      }
      return {
        id: id as NodeId,
        parent: null,
        x: position.x,
        y: position.y,
        title: 'empty node',
        description: null,
        technology: null,
        tags: [],
        links: [],
        color: 'muted',
        shape: 'rectangle',
        style: {
          border: 'dashed',
          opacity: 50,
        },
        kind: LayoutRelationshipsViewResult.Empty,
        level: 0,
        labelBBox: {
          x: position.x,
          y: position.y,
          width: width,
          height: height,
        },
        children: [],
        width,
        height,
        column,
        ports: {
          in: [],
          out: [],
        },
        existsInCurrentView: false,
      }
    }
    const parentId = g.parent(id)

    const children = (g.children(id) as NodeId[] | undefined ?? []).filter(c => !c.endsWith(PortSuffix))

    minX = Math.min(minX, position.x)
    minY = Math.min(minY, position.y)

    const navigateTo = scope ? ifind(element.scopedViews(), v => v.id !== scope.id)?.id ?? null : null

    const inheritFromNode = scope?.findNodeWithElement(element.id)
    const scopedAncestor = scope && !inheritFromNode
      ? ifind(element.ancestors(), a => !!scope.findNodeWithElement(a.id))?.id
      : null
    const inheritFromNodeOrAncestor = inheritFromNode ?? (scopedAncestor && scope?.findNodeWithElement(scopedAncestor))
    // `multiple` is about the ancestor itself, not about the elements inside it
    const inheritedStyle = inheritFromNode?.style ?? omit(inheritFromNodeOrAncestor?.style ?? {}, ['multiple'])

    return {
      id: id as NodeId,
      parent: parentId as NodeId ?? null,
      x: position.x,
      y: position.y,
      title: element.title,
      description: preferSummary(element.$element) ?? null,
      technology: element.technology,
      tags: [...element.tags],
      links: null,
      color: inheritFromNodeOrAncestor?.color ?? element.color,
      shape: inheritFromNode?.shape ?? element.shape,
      icon: inheritFromNode?.icon ?? element.icon ?? 'none' as IconUrl,
      modelRef: element.id,
      kind: element.kind,
      level: nodeLevel(id),
      labelBBox: {
        x: position.x,
        y: position.y,
        width: width,
        height: height,
      },
      style: omit({
        ...inheritedStyle,
        ...element.$element.style,
      }, ['color', 'shape', 'icon']),
      navigateTo,
      ...(children.length > 0 && { depth: nodeDepth(id) }),
      children,
      width,
      height,
      column,
      ports: {
        in: sortedPorts(id, 'in', inPorts),
        out: sortedPorts(id, 'out', outPorts),
      },
      existsInCurrentView: !!inheritFromNode,
    }
  })

  const scopedEdges = scope ? [...scope.edges()] : []
  const edgesByName = new Map(edges.map(edge => [edge.name, edge]))

  return {
    isLarge,
    subjectExistsInScope: !scope || scope.includesElement(subject.id),
    bounds: {
      x: Math.min(minX, 0),
      y: Math.min(minY, 0),
      width: g.graph().width ?? 100,
      height: g.graph().height ?? 100,
    },
    nodes,
    edges: g.edges().reduce((acc, e) => {
      const edge = g.edge(e)
      const ename = e.name
      if (!ename) {
        return acc
      }
      const {
        name,
        source,
        sourceFqn,
        target,
        targetFqn,
        relations,
        sourceHandle,
        targetHandle,
        label,
        navigateTo,
      } = nonNullable(edgesByName.get(ename))
      const onlyRelation = only(relations)
      const scopedEdgesForGroup = scopedEdges.filter(edge => relations.some(r => edge.includesRelation(r.id)))
      const commonScopedStyle = <T>(values: T[]) => {
        const [value] = values
        return values.length > 0 && values.every(v => v === value)
          ? { found: true as const, value }
          : { found: false as const }
      }
      const color = commonScopedStyle(scopedEdgesForGroup.map(edge => edge.color))
      const line = commonScopedStyle(scopedEdgesForGroup.map(edge => edge.line))
      const head = commonScopedStyle(scopedEdgesForGroup.map(edge => edge.head))
      const tail = commonScopedStyle(scopedEdgesForGroup.map(edge => edge.tail))
      // dagre sets the center of the label
      const labelX: unknown = edge['x']
      const labelY: unknown = edge['y']
      invariant(isNumber(labelX) && isNumber(labelY), `dagre should place the label of ${name}`)
      acc.push(exact({
        id: name as EdgeId,
        sourceFqn,
        source: source as NodeId,
        sourceHandle,
        targetFqn,
        target: target as NodeId,
        targetHandle,
        label: label.label,
        labelBBox: {
          x: Math.round(labelX - label.width / 2),
          y: Math.round(labelY - label.height / 2),
          width: label.width,
          height: label.height,
        },
        navigateTo,
        color: color.found ? color.value ?? onlyRelation?.color ?? 'gray' : onlyRelation?.color ?? 'gray',
        existsInCurrentView: !scope || relations.every(r => scope.includesRelation(r.id)),
        points: edge.points.map(p => [p.x, p.y] as Point) as unknown as NonEmptyArray<Point>,
        line: line.found ? line.value ?? onlyRelation?.line ?? 'dashed' : onlyRelation?.line ?? 'dashed',
        head: head.found ? head.value : onlyRelation?.head,
        tail: tail.found ? tail.value : scopedEdgesForGroup.length === 0 ? onlyRelation?.tail : undefined,
        relations: relations.map(r => r.id),
        parent: null,
      }))
      return acc
    }, [] as LayoutRelationshipsViewResult.Edge[]),
  }
}

export function useRelationshipsView(
  subject: Fqn,
  viewId: ViewId | null,
  scope: 'global' | 'view',
): LayoutRelationshipsViewResult {
  const model = useLikeC4Model()
  const { enableNavigateTo } = useEnabledFeatures()
  const [fontsVersion, ensureFontsLoaded] = useEdgeLabelFontLoader()
  const result = useMemo(() => {
    const view = viewId ? model.findView(viewId) : null
    const data = layoutRelationshipsView(
      computeRelationshipsView(subject, model, viewId, scope),
      scope === 'view' ? view : null,
      { withNavigateButtons: enableNavigateTo },
    )

    if (view && (scope === 'global' || !data.subjectExistsInScope)) {
      data.edges = data.edges.map(edge => {
        edge.existsInCurrentView = edge.relations.every(r => view.includesRelation(r))
        return edge
      })
    }

    return Object.assign(data, { subject })
  }, [model, subject, viewId, scope, enableNavigateTo, fontsVersion])

  useEffect(() => {
    ensureFontsLoaded(result.edges.flatMap(edge => edge.label ?? []))
  }, [result])

  return result
}
