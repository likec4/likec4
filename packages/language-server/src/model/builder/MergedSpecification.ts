// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type * as c4 from '@likec4/core'
import type {
  ParsedAstDeployment,
  ParsedAstDeploymentRelation,
  ParsedAstElement,
  ParsedAstRelation,
  ParsedAstSpecification,
  ParsedLikeC4LangiumDocument,
} from '../../ast'
import type { DescriptionFileResolver, WithDescription } from './descriptionFileResolver'
import { assignTagColors } from '@likec4/core/styles'
import { exact, FqnRef } from '@likec4/core/types'
import { isNonEmptyArray, MultiMap, nameFromFqn } from '@likec4/core/utils'
import {
  isEmpty,
  isEmptyish,
  isNonNullish,
  only,
  unique,
} from 'remeda'
import { logger, logWarnError } from '../../logger'

const iconTechPrefixRe = /^(aws|azure|gcp|tech):(.+)$/

/**
 * Derives a human-readable technology string from a built-in icon name.
 * Applies to aws:, azure:, gcp:, and tech: prefixed icons; generic bootstrap: and md: icons are excluded.
 * Strips `-icon` suffix and converts kebab-case to title case.
 *
 * @example
 * deriveTechnologyFromIcon('tech:apache-flink') // "Apache Flink"
 * deriveTechnologyFromIcon('tech:codeclimate-icon') // "Codeclimate"
 * deriveTechnologyFromIcon('aws:simple-storage-service') // "Simple Storage Service"
 * deriveTechnologyFromIcon('bootstrap:house') // undefined
 */
export function deriveTechnologyFromIcon(icon: string | undefined): string | undefined {
  if (!icon) return undefined
  const match = iconTechPrefixRe.exec(icon)
  if (!match) return undefined
  const name = match[2]!.replace(/-icon$/, '')
  return name
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/**
 * Marks the relationship as bidirectional and defaults its tail, so it renders an arrow on both ends.
 * An explicitly styled tail wins.
 */
function applyBidirectional(rel: c4.Relationship, isBidirectional: boolean | undefined): c4.Relationship
function applyBidirectional(
  rel: c4.DeploymentRelationship,
  isBidirectional: boolean | undefined,
): c4.DeploymentRelationship
function applyBidirectional(
  rel: c4.Relationship | c4.DeploymentRelationship,
  isBidirectional: boolean | undefined,
): c4.Relationship | c4.DeploymentRelationship {
  if (!isBidirectional) {
    return rel
  }
  return {
    ...rel,
    isBidirectional,
    tail: rel.tail ?? rel.head ?? 'normal',
  }
}

type MergedSpecs = {
  elements: Record<c4.ElementKind, c4.ElementSpecification>
  deployments: Record<c4.DeploymentKind, c4.ElementSpecification>
  relationships: Record<c4.RelationshipKind, c4.RelationshipSpecification>
  colors: ParsedAstSpecification['colors']
}

/**
 * The `MergedSpecification` class is responsible for merging multiple parsed
 * LikeC4Langium documents into a single specification. It consolidates tags,
 * elements, deployments, relationships, and colors from the provided documents
 * and provides methods to convert parsed models into C4 model elements and relations.
 */
export class MergedSpecification {
  public readonly specs: MergedSpecs = {
    elements: {},
    deployments: {},
    relationships: {},
    colors: {},
  }

  public readonly tags: Readonly<Record<c4.Tag, c4.TagSpecification>>

  public readonly globals: c4.ModelGlobals = {
    predicates: {},
    dynamicPredicates: {},
    styles: {},
  }

  public readonly imports: MultiMap<c4.ProjectId, c4.Fqn, Set<c4.Fqn>> = new MultiMap(Set)

  // If all documents belong to the same project, we can assign this.projectId to that project ID.
  // Otherwise, it will be undefined.
  public readonly projectId: c4.ProjectId | undefined

  public readonly inferTechFromIcon: boolean

  private readonly descriptionFileResolver: DescriptionFileResolver

  constructor(
    docs: ReadonlyArray<ParsedLikeC4LangiumDocument>,
    opts?: {
      inferTechFromIcon?: boolean
      /**
       * Resolves the content of the files referenced with `descriptionFile`
       */
      descriptionFile?: DescriptionFileResolver
    },
  ) {
    this.descriptionFileResolver = opts?.descriptionFile ?? (() => undefined)
    // Null-prototype storage so tags named e.g. `constructor` or `__proto__` are own entries
    const tags = Object.create(null) as ParsedAstSpecification['tags']
    let projectIds = [] as c4.ProjectId[]
    for (const doc of docs) {
      const {
        c4Specification: spec,
        c4Globals,
        c4Imports,
      } = doc

      let docProjectId = doc.likec4ProjectId
      if (isNonNullish(docProjectId)) {
        if (projectIds.length === 0 || projectIds[0] !== docProjectId) {
          projectIds.push(docProjectId)
        }
      }

      for (const [tag, tagSpec] of Object.entries(spec.tags)) {
        const key = tag as c4.Tag
        const existing = Object.hasOwn(tags, key) ? tags[key] : undefined
        // An inline declaration in one document must not overwrite a specification
        // declaration (with its color) from another document, and vice versa
        if (!existing || tagSpec.color || !existing.color) {
          tags[key] = tagSpec
        }
      }
      for (const [kind, elementSpec] of Object.entries(spec.elements)) {
        this.specs.elements[kind as c4.ElementKind] = this.withDescriptionFile(elementSpec)
      }
      for (const [kind, relationSpec] of Object.entries(spec.relationships)) {
        this.specs.relationships[kind as c4.RelationshipKind] = this.withDescriptionFile(relationSpec)
      }
      Object.assign(this.specs.colors, spec.colors)
      for (const [kind, deploymentSpec] of Object.entries(spec.deployments)) {
        this.specs.deployments[kind as c4.DeploymentKind] = this.withDescriptionFile(deploymentSpec)
      }
      Object.assign(this.globals.predicates, c4Globals.predicates)
      Object.assign(this.globals.dynamicPredicates, c4Globals.dynamicPredicates)
      Object.assign(this.globals.styles, c4Globals.styles)

      for (const [projectId, fqn] of c4Imports) {
        this.imports.set(projectId, fqn)
      }
    }
    this.tags = assignTagColors(tags)

    this.projectId = only(projectIds)
    this.inferTechFromIcon = opts?.inferTechFromIcon ?? true
  }

  /**
   * Replaces the reference to a description file with the content of the file.
   * The content of the file replaces an inline description. The inline description stays when the
   * file cannot be read, or when the reference is not valid (the parser drops it then, and the
   * validation reports why - the two together included).
   */
  withDescriptionFile<T extends WithDescription>(
    item: T,
  ): Omit<T, 'descriptionFile'> {
    if (Object.hasOwn(item, 'descriptionFile')) {
      const { descriptionFile, ...rest } = item
      const description = this.descriptionFileResolver(descriptionFile)
      if (description) {
        return { ...rest, description }
      }
      return rest
    }
    return item
  }

  /**
   * Converts a parsed model into a C4 model element.
   */
  toModelElement = (parsed: ParsedAstElement): c4.Element | null => {
    let {
      tags,
      links,
      style,
      id,
      kind,
      title,
      description,
      technology,
      summary,
      metadata,
    } = this.withDescriptionFile(parsed)
    try {
      const __kind = this.specs.elements[kind]
      if (!__kind) {
        logger.warn`No kind '${kind}' found for ${id}`
        return null
      }
      technology ??= __kind.technology
      description ??= __kind.description
      summary ??= __kind.summary
      links ??= __kind.links
      if (__kind.metadata) {
        metadata = { ...__kind.metadata, ...metadata }
      }

      if (isEmptyish(title)) {
        title = __kind.title || nameFromFqn(id)
      }

      if (__kind.tags && isNonEmptyArray(__kind.tags)) {
        tags = tags
          ? unique([
            ...__kind.tags,
            ...tags,
          ])
          : __kind.tags
      }

      const mergedStyle = exact({
        ...__kind.style,
        ...style,
      }) satisfies c4.ElementStyle

      if (!technology && this.inferTechFromIcon) {
        technology = deriveTechnologyFromIcon(mergedStyle.icon)
      }

      return exact({
        metadata: metadata && !isEmpty(metadata) ? metadata : undefined,
        notation: __kind.notation,
        style: mergedStyle,
        links,
        tags,
        summary,
        technology,
        description,
        title,
        kind,
        id,
      })
    } catch (e) {
      logWarnError(e)
    }
    return null
  }

  /**
   * Converts a parsed model into a C4 model relation.
   */
  toModelRelation = (parsed: ParsedAstRelation): c4.Relationship | null => {
    let {
      astPath: _astPath, // omit
      source,
      target,
      kind,
      links,
      id,
      title,
      tags,
      isBidirectional,
      ...model
    } = this.withDescriptionFile(parsed)
    if (isNonNullish(kind) && this.specs.relationships[kind]) {
      const { multiple: _multiple, tags: specTags, ...spec } = this.specs.relationships[kind]
      if (specTags && isNonEmptyArray(specTags)) {
        tags = tags
          ? unique([
            ...specTags,
            ...tags,
          ])
          : specTags
      }
      return applyBidirectional(
        {
          ...spec,
          ...model,
          ...(links && { links }),
          ...(tags && { tags }),
          // Relation has no own title -> inherit from specification (if any)
          title: isEmptyish(title) ? (spec.title ?? title) : title,
          source,
          target,
          kind,
          id,
        } satisfies c4.Relationship,
        isBidirectional,
      )
    }
    return applyBidirectional(
      {
        ...(links && { links }),
        ...model,
        ...(tags && { tags }),
        source,
        target,
        id,
        title,
      } satisfies c4.Relationship,
      isBidirectional,
    )
  }

  /**
   * Converts a parsed deployment model into a C4 deployment model
   */
  toDeploymentElement = (parsed: ParsedAstDeployment): c4.DeploymentElement | null => {
    if ('element' in parsed && !('kind' in parsed)) {
      const instance = this.withDescriptionFile(parsed)
      return {
        ...instance,
        element: FqnRef.flatten(parsed.element),
      }
    }
    if ('element' in parsed) {
      logger.warn`Invalid ParsedAstDeployment ${parsed.id}, has both element and kind properties`
      return null
    }
    try {
      const __kind = this.specs.deployments[parsed.kind as c4.DeploymentKind]
      if (!__kind) {
        logger.warn`No kind ${parsed.kind} found for ${parsed.id}`
        return null
      }
      let {
        id,
        style,
        title,
        ...rest
      } = this.withDescriptionFile(parsed)
      title = title === nameFromFqn(parsed.id) && __kind.title ? __kind.title : title
      return exact({
        ...__kind,
        ...rest,
        title,
        style: exact({
          ...__kind.style,
          ...style,
        }) satisfies c4.ElementStyle,
        id,
      })
    } catch (e) {
      logWarnError(e)
    }
    return null
  }

  /**
   * Converts a parsed deployment relation into a C4 deployment relation.
   */
  toDeploymentRelation = (parsed: ParsedAstDeploymentRelation): c4.DeploymentRelationship | null => {
    let {
      astPath: _astPath, // omit
      source,
      target,
      kind,
      links,
      id,
      tags,
      isBidirectional,
      ...model
    } = this.withDescriptionFile(parsed)
    if (isNonNullish(kind) && this.specs.relationships[kind as c4.RelationshipKind]) {
      const spec = this.specs.relationships[kind as c4.RelationshipKind]!
      const { multiple: _multiple, tags: specTags, ...restSpec } = spec
      if (specTags && isNonEmptyArray(specTags)) {
        tags = tags
          ? unique([
            ...specTags,
            ...tags,
          ])
          : specTags
      }
      return applyBidirectional(
        {
          ...restSpec,
          ...model,
          ...(links && { links }),
          ...(tags && { tags }),
          source,
          target,
          kind,
          id,
        } satisfies c4.DeploymentRelationship,
        isBidirectional,
      )
    }
    return applyBidirectional(
      {
        ...(links && { links }),
        ...model,
        ...(tags && { tags }),
        source,
        target,
        id,
      } satisfies c4.DeploymentRelationship,
      isBidirectional,
    )
  }
}
