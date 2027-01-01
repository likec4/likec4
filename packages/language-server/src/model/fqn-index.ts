// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { LikeC4Services } from '../module'
import type { Project, ProjectElements } from '../workspace'
import { invariant, nonNullable } from '@likec4/core'
import { type NonEmptyArray, Fqn, isAnyOf } from '@likec4/core/types'
import {
  ancestorsFqn,
  compareNatural,
  ifilter,
  imap,
  MultiMap,
  sortNaturalByFqn,
  toArray,
} from '@likec4/core/utils'
import {
  type LangiumDocument,
  type Stream,
  AstUtils,
  DocumentState,
  SimpleCache,
  stream,
  UriUtils,
} from 'langium'
import { filter, flatMap, forEach, hasAtLeast, isTruthy, pipe } from 'remeda'
import {
  type AstNodeDescriptionWithFqn,
  type LikeC4LangiumDocument,
  ast,
  ElementOps,
  isLikeC4LangiumDocument,
} from '../ast'
import { logger } from '../logger'
import { AutoDispose, UniqueSingleMap } from '../utils'
import { readStrictFqn } from '../utils/elementRef'

const isIndexableElement = isAnyOf(ast.isElement, ast.isExtendElement)

export class FqnIndex<AstNd = ast.Element> extends AutoDispose {
  protected documentCache: SimpleCache<string, DocumentFqnIndex>
  /**
   * What is computed for a project from the indexes of its documents, see {@link of}.
   * Kept by the project, so a replaced project starts anew.
   */
  protected projectIndexes = new WeakMap<Project, ProjectFqnIndex>()

  protected logger = logger.getChild('fqn-index')

  constructor(
    protected services: LikeC4Services,
  ) {
    super(services.shared)

    this.onDispose(
      this.documentCache = new SimpleCache(),
      services.shared.workspace.DocumentBuilder.onDocumentResetBelow(
        DocumentState.IndexedContent,
        ({ doc }) => {
          if (this.documentCache.delete(doc.textDocument.uri) && this.logger.isEnabledFor('trace')) {
            this.logger.trace(
              `clear cache for ${services.shared.workspace.WorkspaceManager.relativePath(doc.textDocument.uri)}`,
            )
          }
        },
      ),
      services.shared.workspace.DocumentBuilder.onDocumentPhase(
        DocumentState.IndexedContent,
        (doc) => {
          if (isLikeC4LangiumDocument(doc)) {
            this.documentCache.set(doc.textDocument.uri, this.createDocumentIndex(doc))
            this.clearProjectIndexes(doc)
          }
        },
      ),
      services.shared.workspace.DocumentBuilder.onUpdate((_changed, deleted) => {
        if (deleted.length > 0) { // react only on deleted documents
          forEach(deleted, uri => this.documentCache.delete(uri.toString()))
        }
        this.clearProjectIndexes()
      }),
    )
  }

  /**
   * Clears what is computed for the projects of the document, or for all projects
   */
  protected clearProjectIndexes(document?: LangiumDocument): void {
    if (!document) {
      this.projectIndexes = new WeakMap()
      return
    }
    const projects = this.services.shared.workspace.ProjectsManager
    this.projectIndexes.delete(projects.ownerOf(document))
    for (const project of projects.projectsOf(document)) {
      this.projectIndexes.delete(project)
    }
  }

  /**
   * The elements of the project: everything this index knows about its documents, put together.
   * Ask the project for it, {@link Project.elements} or {@link Project.deployments}.
   */
  public of(project: Project): ProjectElements {
    let index = this.projectIndexes.get(project)
    if (!index) {
      index = new ProjectFqnIndex(() =>
        project.documents
          .filter(doc => doc.state >= DocumentState.IndexedContent)
          .map(doc => this.get(doc))
      )
      this.projectIndexes.set(project, index)
    }
    return index
  }

  public get(document: LikeC4LangiumDocument): DocumentFqnIndex {
    if (document.state < DocumentState.IndexedContent) {
      this.logger.warn(
        `document {doc} is in state {state}, expected at least IndexedContent ({expect}). This may lead to incorrect FQN resolution.`,
        {
          doc: UriUtils.basename(document.uri),
          state: document.state,
          expect: DocumentState.IndexedContent,
        },
      )
    }
    return this.documentCache.get(document.textDocument.uri, () => {
      const index = this.createDocumentIndex(document)
      this.clearProjectIndexes(document)
      return index
    })
  }

  public resolve(reference: ast.Referenceable): Fqn {
    if (reference.$type === 'Imported') {
      return this.getFqn(reference.imported.ref as AstNd)
    }
    if (reference.$type === 'Element') {
      return this.getFqn(reference as AstNd)
    }
    return this.services.likec4.DeploymentsIndex.getFqn(reference)
  }

  public getFqn(el: AstNd): Fqn {
    invariant(ast.isElement(el) || ast.isDeploymentElement(el))
    let id = ElementOps.readId(el)
    if (isTruthy(id)) {
      return id
    }
    // Document index is not yet created
    const doc = AstUtils.getDocument(el)
    if (doc.state < DocumentState.IndexedContent) {
      this.logger.warn(
        `document {doc} is not yet indexed, creating on the fly to resolve FQN for element {el}`,
        {
          el: el.name ?? el.$type,
          doc: UriUtils.basename(doc.uri),
        },
      )
    }
    // Side effect - parse document that also sets element fqn
    this.updateDocumentIndex(doc)
    // This will create the document index
    return nonNullable(ElementOps.readId(el), 'Element fqn must be set, invalid state')
  }

  protected updateDocumentIndex(doc: LangiumDocument): asserts doc is LikeC4LangiumDocument {
    invariant(isLikeC4LangiumDocument(doc))
    const index = this.createDocumentIndex(doc)
    this.documentCache.set(doc.textDocument.uri, index)

    this.clearProjectIndexes(doc)

    if (doc.state < DocumentState.IndexedContent) {
      this.logger.warn(
        `document {doc} is in state {state}, expected at least IndexedContent ({expect}). This may lead to incorrect FQN resolution.`,
        {
          doc: UriUtils.basename(doc.uri),
          state: doc.state,
          expect: DocumentState.IndexedContent,
        },
      )
    }
  }

  protected createDocumentIndex(document: LikeC4LangiumDocument): DocumentFqnIndex {
    const { models, diffs } = document.parseResult.value
    const rootElements = [...models, ...diffs.flatMap(d => d.adds)].flatMap(c => c.elements.filter(isIndexableElement))

    if (rootElements.length === 0) {
      return DocumentFqnIndex.EMPTY
    }
    const root = new Array<AstNodeDescriptionWithFqn>()
    const children = new MultiMap<Fqn, AstNodeDescriptionWithFqn>()
    const descendants = new MultiMap<Fqn, AstNodeDescriptionWithFqn>()
    const byfqn = new MultiMap<Fqn, AstNodeDescriptionWithFqn>()
    const Descriptions = this.services.workspace.AstNodeDescriptionProvider

    const createAndSaveDescription = (node: ast.Element, name: string, fqn: Fqn): AstNodeDescriptionWithFqn => {
      const desc = Object.assign(
        Descriptions.createDescription(node, name, document),
        { id: fqn },
      )
      ElementOps.writeId(node, fqn)
      byfqn.set(fqn, desc)
      return desc
    }

    function traverseElement(el: ast.Element, parentFqn: Fqn | null): NonEmptyArray<AstNodeDescriptionWithFqn> {
      const thisFqn = Fqn(el.name, parentFqn)
      const desc = createAndSaveDescription(el, el.name, thisFqn)
      if (!parentFqn) {
        root.push(desc)
      } else {
        children.set(parentFqn, desc)
      }

      const nested = filter(el.body?.elements ?? [], isIndexableElement)
      if (!hasAtLeast(nested, 1)) {
        return [desc]
      }

      const traversedNested = flatMap(nested, child => traverseElement(child, thisFqn))
      for (const descendant of traversedNested) {
        descendants.set(thisFqn, descendant)
      }

      return [desc, ...traversedNested]
    }

    function traverseExtendElement(el: ast.ExtendElement) {
      const thisFqn = readStrictFqn(el.element)
      const nested = pipe(
        el.body?.elements ?? [],
        filter(ast.isElement),
        flatMap(child => traverseElement(child, thisFqn)),
      )
      if (nested.length === 0) {
        return
      }
      for (const ancestor of [thisFqn, ...ancestorsFqn(thisFqn)]) {
        for (const child of nested) {
          descendants.set(ancestor, child)
        }
      }
    }

    for (const node of rootElements) {
      try {
        if (ast.isExtendElement(node)) {
          traverseExtendElement(node)
          continue
        }
        traverseElement(node, null)
      } catch (error) {
        this.logger.warn(
          `Error while traversing element {el} in document {doc}`,
          {
            el: node.$type,
            doc: UriUtils.basename(document.uri),
            error,
          },
        )
      }
    }

    return new DocumentFqnIndex(root, children, descendants, byfqn)
  }
}

function compareNaturalByName(a: AstNodeDescriptionWithFqn, b: AstNodeDescriptionWithFqn) {
  return compareNatural(a.name, b.name)
}

export class DocumentFqnIndex {
  static readonly EMPTY = new DocumentFqnIndex(
    [],
    new MultiMap(),
    new MultiMap(),
    new MultiMap(),
  )

  constructor(
    private _rootElements: Array<AstNodeDescriptionWithFqn>,
    /**
     * direct children of elements
     */
    private _children: MultiMap<Fqn, AstNodeDescriptionWithFqn>,
    /**
     * All descendants of an element (unique by name)
     */
    private _descendants: MultiMap<Fqn, AstNodeDescriptionWithFqn>,
    /**
     * All elements by FQN
     */
    private _byfqn: MultiMap<Fqn, AstNodeDescriptionWithFqn>,
  ) {}

  public rootElements(): readonly AstNodeDescriptionWithFqn[] {
    return this._rootElements
  }

  public byFqn(fqn: Fqn): readonly AstNodeDescriptionWithFqn[] {
    return this._byfqn.get(fqn) ?? []
  }

  /**
   * All elements of the document
   */
  public elements(): readonly AstNodeDescriptionWithFqn[] {
    return [...this._byfqn.values()]
  }

  public children(parent: Fqn): readonly AstNodeDescriptionWithFqn[] {
    return this._children.get(parent) ?? []
  }

  public descendants(nodeName: Fqn): readonly AstNodeDescriptionWithFqn[] {
    return this._descendants.get(nodeName) ?? []
  }
}

/**
 * The elements of one project, from the indexes of its documents.
 * Created again when a document of the project is indexed, so everything asked is kept.
 */
class ProjectFqnIndex implements ProjectElements {
  #all: AstNodeDescriptionWithFqn[] | undefined
  #roots: AstNodeDescriptionWithFqn[] | undefined
  #byFqn: Map<Fqn, AstNodeDescriptionWithFqn[]> | undefined
  readonly #children = new Map<Fqn, AstNodeDescriptionWithFqn[]>()
  readonly #uniqueDescendants = new Map<Fqn, AstNodeDescriptionWithFqn[]>()

  constructor(
    /**
     * Indexes of the documents of the project, in document order
     */
    private readonly documents: () => DocumentFqnIndex[],
  ) {}

  all(): Stream<AstNodeDescriptionWithFqn> {
    return stream(this.#all ??= this.documents().flatMap(doc => doc.elements()))
  }

  roots(): Stream<AstNodeDescriptionWithFqn> {
    return stream(this.#roots ??= this.documents().flatMap(doc => doc.rootElements()))
  }

  byFqn(fqn: Fqn): Stream<AstNodeDescriptionWithFqn> {
    let byFqn = this.#byFqn
    if (!byFqn) {
      byFqn = this.#byFqn = new Map()
      for (const doc of this.documents()) {
        for (const el of doc.elements()) {
          const same = byFqn.get(el.id)
          if (same) {
            same.push(el)
          } else {
            byFqn.set(el.id, [el])
          }
        }
      }
    }
    return stream(byFqn.get(fqn) ?? [])
  }

  childrenOf(parent: Fqn): Stream<AstNodeDescriptionWithFqn> {
    let children = this.#children.get(parent)
    if (!children) {
      const allchildren = new UniqueSingleMap<string, AstNodeDescriptionWithFqn>()
      for (const doc of this.documents()) {
        for (const child of doc.children(parent)) {
          allchildren.set(child.name, child)
        }
      }
      children = Array.from(allchildren.uniqueValues()).toSorted(compareNaturalByName)
      this.#children.set(parent, children)
    }
    return stream(children)
  }

  uniqueDescendantsOf(parent: Fqn): Stream<AstNodeDescriptionWithFqn> {
    let unique = this.#uniqueDescendants.get(parent)
    if (!unique) {
      const children = new UniqueSingleMap<string, AstNodeDescriptionWithFqn>(),
        descendants = new UniqueSingleMap<string, AstNodeDescriptionWithFqn>()

      for (const doc of this.documents()) {
        for (const child of doc.children(parent)) {
          children.set(child.name, child)
        }
        for (const desc of doc.descendants(parent)) {
          descendants.set(desc.name, desc)
        }
      }

      const uniqueDescendants = pipe(
        descendants.uniqueEntries(),
        // Exclude descendants if there is a child with the same name
        imap(([name, desc]) => children.has(name) ? null : desc),
        ifilter(isTruthy),
        toArray(),
        sortNaturalByFqn(),
      )

      unique = [
        ...Array.from(children.uniqueValues()).toSorted(compareNaturalByName),
        ...uniqueDescendants,
      ]
      this.#uniqueDescendants.set(parent, unique)
    }
    return stream(unique)
  }
}
