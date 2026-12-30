import { RelationshipEdge } from './edges/RelationshipEdge'
import { SequenceStepEdge } from './edges/SequenceStepEdge'
import {
  CompoundDeploymentNode,
  CompoundElementNode,
  DeploymentNode,
  ElementNode,
  GraphElementNode,
  SequenceActorNode,
  SequenceSubflowArea,
  ViewGroupNode,
} from './nodes'

export const BuiltinNodes = {
  ElementNode,
  DeploymentNode,
  CompoundElementNode,
  CompoundDeploymentNode,
  ViewGroupNode,
  SequenceActorNode,
  SequenceSubflowArea,
  GraphElementNode,
}

export const BuiltinEdges = {
  RelationshipEdge,
  SequenceStepEdge,
}
