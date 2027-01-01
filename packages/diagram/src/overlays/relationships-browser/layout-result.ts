import type { DiagramEdge, DiagramNode, DiagramView, ElementKind, Fqn, MarkdownOrString } from '@likec4/core/types'
import type { RelationshipsBrowserTypes } from './_types'

// Apart from `layout.ts`: the state machine needs the result, but not dagre and the text measurement,
// which are loaded with the component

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
