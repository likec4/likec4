// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2025 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { ProjectId } from '@likec4/core'
import type { LikeC4Services } from '../module'
import { hasProp, invariant, MultiMap, objectHash } from '@likec4/core/utils'
import { type LangiumDocument, Disposable, DocumentState, Emitter } from 'langium'
import { pipe } from 'remeda'
import {
  type LikeC4DocumentProps,
  type LikeC4LangiumDocument,
  type ParsedLikeC4LangiumDocument,
  isLikeC4LangiumDocument,
  isParsedLikeC4LangiumDocument,
  isValidationStateChanged,
  LikeC4DocumentPropKeys,
} from '../ast'
import { logger as rootLogger } from '../logger'
import { AutoDispose, stringHash } from '../utils'
import { BaseParser } from './parser/Base'
import { DeploymentModelParser } from './parser/DeploymentModelParser'
import { DeploymentViewParser } from './parser/DeploymentViewParser'
import { DiffParser } from './parser/DiffParser'
import { ExpressionV2Parser } from './parser/FqnRefParser'
import { GlobalsParser } from './parser/GlobalsParser'
import { ImportsParser } from './parser/ImportsParser'
import { ModelParser } from './parser/ModelParser'
import { PredicatesParser } from './parser/PredicatesParser'
import { SpecificationParser } from './parser/SpecificationParser'
import { ViewsParser } from './parser/ViewsParser'

export type ModelParsedListener = () => void

const DocumentParserFromMixins = pipe(
  BaseParser,
  ExpressionV2Parser,
  ImportsParser,
  ModelParser,
  DiffParser,
  DeploymentModelParser,
  DeploymentViewParser,
  PredicatesParser,
  SpecificationParser,
  ViewsParser,
  GlobalsParser,
)

export class DocumentParser extends DocumentParserFromMixins {
}

type DidParsedLikeC4LangiumDocument = {
  doc: ParsedLikeC4LangiumDocument
  /**
   * True if parser was recreated after validation
   */
  afterValidation: boolean
}

type ParsedListener = (event: DidParsedLikeC4LangiumDocument) => void

export class LikeC4ModelParser extends AutoDispose {
  #logger = rootLogger.getChild('parser')

  private readonly onDidParsedEmitter: Emitter<DidParsedLikeC4LangiumDocument>

  constructor(private services: LikeC4Services) {
    super(services.shared)

    this.onDispose(
      this.onDidParsedEmitter = new Emitter<DidParsedLikeC4LangiumDocument>(),
      // Clear cached parser when document is unlinked
      services.shared.workspace.DocumentBuilder.onDocumentResetBelow(
        DocumentState.Linked,
        ({ doc, resetTo, previous }) => {
          this.#logger.trace(
            'clear cached parser {doc} on reset below Linked (resetTo: {resetTo}, was: {previous})',
            {
              doc: services.shared.workspace.WorkspaceManager.relativePath(doc.uri),
              resetTo,
              previous,
            },
          )
          this.cleanParserState(doc)
        },
      ),
      // Parse documents when they are linked
      services.shared.workspace.DocumentBuilder.onDocumentPhase(
        DocumentState.Linked,
        async doc => {
          if (isParsedLikeC4LangiumDocument(doc)) {
            this.#logger.warn('Document {doc} was validated, we will reparse it', {
              doc: services.shared.workspace.WorkspaceManager.relativePath(doc.uri),
            })
          }
          const parser = this.createParser(doc)
          this.notifyListeners(parser.doc, false)
        },
      ),
      // Parser created at Linked phase does not know about validation errors (there are no diagnostics yet).
      // Compare with the validation state the parser was created with, not with the previous state of the document:
      // document may be relinked with the same errors, and parser must be recreated anyway.
      services.shared.workspace.DocumentBuilder.onDocumentPhase(
        DocumentState.Validated,
        doc => {
          if (
            !isParsedLikeC4LangiumDocument(doc) || !isValidationStateChanged(doc, doc.likec4Parser)
          ) {
            return
          }
          const parser = this.createParser(doc)
          this.notifyListeners(parser.doc, true)
        },
      ),
      () => {
        services.shared.workspace.LangiumDocuments.sorted.forEach(doc => {
          if (isLikeC4LangiumDocument(doc)) {
            this.cleanParserState(doc)
          }
        })
      },
    )
  }

  /**
   * Subscribe to events when document is parsed: when it is linked, and once more after validation
   * if the validation state differs from the one parser was created with (`afterValidation` is set)
   */
  onDocumentParsed(listener: ParsedListener): Disposable {
    return this.onDidParsedEmitter.event(listener)
  }

  /**
   * Subscribe to events when document is reparsed after validation
   * (validation state differs from the one parser was created with)
   */
  onReparsedAfterValidation(listener: ParsedListener): Disposable {
    return this.onDidParsedEmitter.event(event => {
      if (event.afterValidation) {
        listener(event)
      }
    })
  }

  private notifyListeners(doc: ParsedLikeC4LangiumDocument, afterValidation: boolean): void {
    try {
      this.onDidParsedEmitter.fire({
        doc,
        afterValidation,
      })
    } catch (error) {
      this.#logger.warn('Error in reparsed listener', { error })
    }
  }

  documents(projectId: ProjectId): ParsedLikeC4LangiumDocument[] {
    return this.services.shared.workspace.LangiumDocuments
      .projectDocuments(projectId)
      .map(doc => this.parse(doc))
  }

  parse(doc: LangiumDocument): ParsedLikeC4LangiumDocument {
    const parser = this.forDocument(doc)
    return parser.doc
  }

  forDocument(doc: LangiumDocument): DocumentParser {
    invariant(isLikeC4LangiumDocument(doc), `Document ${doc.uri.toString()} is not a LikeC4 document`)
    return doc.likec4Parser ??= this.createParser(doc)
  }

  private cleanParserState(doc: LikeC4LangiumDocument): void {
    doc.likec4Parser?.dispose()
    for (const key of LikeC4DocumentPropKeys) {
      delete doc[key]
    }
  }

  private createParser(doc: LangiumDocument): DocumentParser {
    invariant(isLikeC4LangiumDocument(doc), `Document ${doc.uri.toString()} is not a LikeC4 document`)
    this.cleanParserState(doc)
    const project = this.services.shared.workspace.ProjectsManager.getProject(doc)
    const docpath = this.services.shared.workspace.WorkspaceManager.relativePath(doc.uri)
    if (this.#logger.isEnabledFor('trace')) {
      this.#logger.trace(`project {project}, create parser {doc}`, {
        project: project.id,
        doc: docpath,
      })
    }
    if (doc.state < DocumentState.Linked) {
      this.#logger.error(`document {doc} is not linked, state is {state}`, {
        doc: docpath,
        state: doc.state,
      })
    }

    const props: Omit<Required<LikeC4DocumentProps>, 'diagnostics' | 'likec4Parser'> = {
      c4Specification: {
        // Null-prototype storage: valid tag names such as `constructor`, `toString`
        // or `__proto__` must be storable as own entries, not resolve via Object.prototype
        tags: Object.create(null),
        elements: {},
        relationships: {},
        colors: {},
        deployments: {},
      },
      c4Elements: [],
      c4ExtendElements: [],
      c4ExtendDeployments: [],
      c4ExtendRelations: [],
      c4Relations: [],
      c4Deployments: [],
      c4DeploymentRelations: [],
      c4Globals: {
        predicates: {},
        dynamicPredicates: {},
        styles: {},
      },
      c4Views: [],
      c4Imports: new MultiMap(Set),
      c4Diffs: [],
      c4DescriptionFiles: new Set(),
    }
    const parser = new DocumentParser(
      this.services,
      Object.assign(doc, props) as ParsedLikeC4LangiumDocument,
      project,
    )
    try {
      parser.parseSpecification()
      parser.parseImports()
      parser.parseModel()
      parser.parseDiffs()
      parser.parseDeployment()
      parser.parseGlobals()
      parser.parseViews()
    } catch (error) {
      this.cleanParserState(doc)
      this.#logger.warn({
        message: 'error parsing document',
        project: project.id,
        doc: docpath,
        error,
      })
      throw new Error(`Error parsing document ${docpath}`, { cause: error })
    }
    parser.hash = stringHash(parser.docPathInProject)
    for (const key of LikeC4DocumentPropKeys) {
      try {
        if (!hasProp(doc, key) || key === 'likec4Parser') {
          continue
        }
        const value = key === 'c4Imports' ? doc.c4Imports.toJSON() : doc[key]
        parser.hash = objectHash([parser.hash, value])
      } catch (error) {
        this.#logger.warn({
          message: 'error hashing document property',
          project: project.id,
          doc: docpath,
          property: key,
          error,
        })
      }
    }
    doc.likec4Parser = parser
    return parser
  }
}
