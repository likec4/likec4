// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { LikeC4Services } from '../module'
import { type GuardedBy, isAnyOf } from '@likec4/core/types'
import { onNextTick } from '@likec4/core/utils'
import { loggable } from '@likec4/log'
import { DocumentState } from 'langium'
import { isNullish } from 'remeda'
import { DiagnosticSeverity } from 'vscode-languageserver-types'
import { type LikeC4AstNode, type LikeC4LangiumDocument, ast } from '../ast'
import { logger } from '../logger'
import {
  deployedInstanceChecks,
  deploymentNodeChecks,
  deploymentRelationChecks,
  extendDeploymentChecks,
} from './deployment-checks'
import { diffRemoveEntryChecks, modelDiffChecks } from './diff'
import {
  dynamicViewDisplayVariant,
  stepSeries,
  stepSingle,
  subflowStep,
} from './dynamic-view'
import { checkElement } from './element'
import { checkElementRef } from './element-ref'
import { extendElementChecks, extendRelationSingleValueChecks } from './extend-single-values'
import { checkImportsFromPoject } from './imports'
import { markdownRefsChecks } from './markdown-refs'
import {
  colorLiteralRuleChecks,
  descriptionFileRuleChecks,
  iconPropertyRuleChecks,
  opacityPropertyRuleChecks,
} from './property-checks'
import { checkRelationBody, extendRelationChecks, relationChecks } from './relation'
import {
  checkDeploymentNodeKind,
  checkElementKind,
  checkGlobalPredicate,
  checkGlobals,
  checkGlobalStyleId,
  checkModel,
  checkRelationshipKind,
  checkSpecificationRule,
  checkTag,
} from './specification'
import { viewChecks, viewOrderChecks, viewRuleAutoLayoutChecks } from './view'
import { viewRuleRankChecks, viewRuleRelationshipStyleChecks } from './view-checks'
import {
  checkFqnExprWith,
  checkFqnRefExpr,
  checkIncomingRelationExpr,
  checkOutgoingRelationExpr,
  checkRelationExpr,
  checkRelationExprWith,
} from './view-predicates'

export { LikeC4DocumentValidator } from './DocumentValidator'

export const isValidatableAstNode = isAnyOf(
  ast.isImportsFromPoject,
  ast.isImported,
  ast.isGlobals,
  ast.isGlobalPredicateGroup,
  ast.isGlobalDynamicPredicateGroup,
  ast.isGlobalStyle,
  ast.isGlobalStyleGroup,
  ast.isFqnExprWith,
  ast.isRelationExprWith,
  ast.isFqnExpr,
  ast.isRelationExpr,
  ast.isStepStatement,
  ast.isDeploymentViewRule,
  ast.isDeploymentViewRulePredicate,
  ast.isExpressionV2,
  ast.isRelationExpr,
  ast.isFqnRefExpr,
  ast.isViewProperty,
  ast.isStyleProperty,
  ast.isTags,
  ast.isViewRule,
  ast.isDynamicViewRule,
  ast.isLikeC4View,
  ast.isViewRuleStyleOrGlobalRef,
  ast.isDeployedInstance,
  ast.isDeploymentNode,
  ast.isDeploymentRelation,
  ast.isRelationshipStyleProperty,
  ast.isDynamicViewDisplayVariantProperty,
  ast.isMetadataBody,
  ast.isMetadataProperty,
  ast.isRelation,
  ast.isRelationBody,
  ast.isElementProperty,
  ast.isStringProperty,
  ast.isNavigateToProperty,
  ast.isElement,
  ast.isElementBody,
  ast.isElementStyleProperty,
  ast.isElementRef,
  ast.isExtendElement,
  ast.isExtendElementBody,
  ast.isExtendDeployment,
  ast.isExtendDeploymentBody,
  ast.isExtendRelation,
  ast.isExtendRelationBody,
  ast.isSpecificationElementKind,
  ast.isSpecificationRelationshipKind,
  ast.isSpecificationDeploymentNodeKind,
  ast.isSpecificationTag,
  ast.isSpecificationColor,
  ast.isSpecificationRule,
  ast.isExpressions,
  ast.isColorLiteral,
  ast.isModelDiff,
  ast.isDiffStringProperty,
  ast.isDiffRemoveEntry,
)
export type ValidatableAstNode = GuardedBy<typeof isValidatableAstNode>

const findInvalidContainer = (node: LikeC4AstNode): ValidatableAstNode | undefined => {
  let nd = node as LikeC4AstNode | LikeC4AstNode['$container']
  while (nd && !ast.isLikeC4Grammar(nd)) {
    if (isValidatableAstNode(nd)) {
      return nd
    }
    nd = nd.$container
  }
  return undefined
}

export function checksFromDiagnostics(doc: LikeC4LangiumDocument) {
  const errors = doc.state >= DocumentState.Validated
    ? (doc.diagnostics?.filter(d => d.severity === DiagnosticSeverity.Error) ?? [])
    : []
  const invalidNodes = new WeakSet<LikeC4AstNode>()
  for (const { node } of errors) {
    if (isNullish(node) || invalidNodes.has(node)) {
      continue
    }
    invalidNodes.add(node)
    if (!isValidatableAstNode(node)) {
      const container = findInvalidContainer(node)
      if (container) {
        invalidNodes.add(container)
      }
    }
  }
  return {
    isValid: (n: ValidatableAstNode | undefined): n is ValidatableAstNode => !!n && !invalidNodes.has(n),
    isInvalid: (n: ValidatableAstNode) => invalidNodes.has(n),
    invalidNodes,
  }
}
export type ChecksFromDiagnostics = ReturnType<typeof checksFromDiagnostics>
export type IsValidFn = ChecksFromDiagnostics['isValid']
export type IsInvalidFn = ChecksFromDiagnostics['isInvalid']

export function registerValidationChecks(services: LikeC4Services) {
  logger.debug('registerValidationChecks')
  const registry = services.validation.ValidationRegistry
  registry.register<ast.LikeC4AstType>({
    DeployedInstance: deployedInstanceChecks(services),
    DeploymentNodeKind: checkDeploymentNodeKind(services),
    DeploymentNode: deploymentNodeChecks(services),
    DeploymentRelation: deploymentRelationChecks(services),
    ExtendDeployment: extendDeploymentChecks(services),
    ExtendElement: extendElementChecks(services),
    ExtendRelation: [extendRelationChecks(services), extendRelationSingleValueChecks(services)],
    FqnRefExpr: checkFqnRefExpr(services),
    RelationExpr: checkRelationExpr(services),
    OpacityProperty: opacityPropertyRuleChecks(services),
    IconProperty: iconPropertyRuleChecks(services),
    DescriptionFileProperty: descriptionFileRuleChecks(services),
    SpecificationRule: checkSpecificationRule(services),
    Model: checkModel(services),
    Globals: checkGlobals(services),
    GlobalPredicateGroup: checkGlobalPredicate(services),
    GlobalDynamicPredicateGroup: checkGlobalPredicate(services),
    GlobalStyleId: checkGlobalStyleId(services),
    Step: stepSingle(services),
    StepSeries: stepSeries(services),
    SubflowStep: subflowStep(services),
    LikeC4View: viewChecks(services),
    Element: checkElement(services),
    ElementRef: checkElementRef(services),
    ElementKind: checkElementKind(services),
    Relation: relationChecks(services),
    RelationBody: checkRelationBody(services),
    Tag: checkTag(services),
    FqnExprWith: checkFqnExprWith(services),
    RelationExprWith: checkRelationExprWith(services),
    RelationshipKind: checkRelationshipKind(services),
    IncomingRelationExpr: checkIncomingRelationExpr(services),
    OutgoingRelationExpr: checkOutgoingRelationExpr(services),
    ImportsFromPoject: checkImportsFromPoject(services),
    // Imported: checkImported(services),
    ColorLiteral: colorLiteralRuleChecks(services),
    DynamicViewDisplayVariantProperty: dynamicViewDisplayVariant(services),
    ViewRuleRank: viewRuleRankChecks(services),
    ViewRuleRelationshipStyle: viewRuleRelationshipStyleChecks(services),
    ViewOrderProperty: viewOrderChecks(services),
    ModelDiff: modelDiffChecks(services),
    DiffRemoveEntry: diffRemoveEntryChecks(services),
    ViewRuleAutoLayout: viewRuleAutoLayoutChecks(services),
    MarkdownOrString: markdownRefsChecks(services),
  })
  const connection = services.shared.lsp.Connection
  if (connection) {
    // delay initialization
    onNextTick(() => {
      // workaround for bug in langium
      services.shared.workspace.autoDispose(
        services.shared.workspace.DocumentBuilder.onUpdate((_, deleted) => {
          for (const uri of deleted) {
            logger.debug(`clear diagnostics for deleted ${uri.path}`)
            connection.sendDiagnostics({
              uri: uri.toString(),
              diagnostics: [],
            }).catch(e => logger.error(loggable(e)))
          }
        }),
      )
    })
  }
}
