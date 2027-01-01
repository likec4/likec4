import type { NonEmptyReadonlyArray, ProjectId } from '@likec4/core'
import type { LangiumDocument, Stream, URI } from 'langium'
import type { LikeC4SharedServices } from '../module'
import type { ProjectsLookup } from './ProjectsLookup'
import { getOrCreate, onNextTick } from '@likec4/core/utils'
import { DefaultLangiumDocuments, stream } from 'langium'
import { hasAtLeast, pipe, reduce } from 'remeda'
import { type LikeC4LangiumDocument, isLikeC4UserDocument } from '../ast'
import { compareByUri } from '../utils/compareByUri'

export class LangiumDocuments extends DefaultLangiumDocuments {
  constructor(protected override services: LikeC4SharedServices) {
    super(services)
    onNextTick(() => {
      services.workspace.autoDispose(
        services.workspace.ProjectsManager.onProjectsUpdate(() => {
          this.resetCaches()
        }),
        services.workspace.WorkspaceManager.onForceCleanCache(() => {
          this.resetCaches()
        }),
      )
    })
  }

  /**
   * Ownership and inclusion of documents, including documents of external projects
   */
  protected get projectsLookup(): ProjectsLookup {
    return this.services.workspace.ProjectsLookup
  }

  /**
   * Documents sorted by URI (natural hierarchical order), lazily computed.
   * Langium's trie keeps tree order, but model building relies on stable URI order.
   */
  private cache = {
    sorted: null as LangiumDocument[] | null,
    allLikeC4: null as LikeC4LangiumDocument[] | null,
    userDocuments: null as LikeC4LangiumDocument[] | null,
    byProject: new Map<ProjectId, LikeC4LangiumDocument[]>(),
  }

  /**
   * All documents sorted by URI (natural hierarchical order)
   */
  public get sorted(): readonly LangiumDocument[] {
    return this.cache.sorted ??= this.documentTrie.all().sort(compareByUri)
  }

  /**
   * LikeC4 user documents, including excluded ones, sorted by URI.
   * Ensures the project ID is set for each document.
   */
  private get likec4(): readonly LikeC4LangiumDocument[] {
    return this.cache.allLikeC4 ??= this.sorted.filter((doc): doc is LikeC4LangiumDocument => {
      if (!isLikeC4UserDocument(doc)) {
        return false
      }
      // Ensure project ID is set
      doc.likec4ProjectId = this.projectsLookup.ownerProjectId(doc)
      return true
    })
  }

  /**
   * Returns all user documents (without excluded documents)
   * !Important: Does not ensure project ID is set for each document
   */
  get userDocuments(): readonly LikeC4LangiumDocument[] {
    return this.cache.userDocuments ??= this.sorted.filter((doc): doc is LikeC4LangiumDocument =>
      isLikeC4UserDocument(doc) && !this.projectsLookup.isExcluded(doc)
    )
  }

  /**
   * Returns all documents
   * For LikeC4 user documents ensures project IDs are set
   */
  override get all(): Stream<LangiumDocument> {
    return stream(this.sorted).map(doc => {
      if (isLikeC4UserDocument(doc)) {
        doc.likec4ProjectId ??= this.projectsLookup.ownerProjectId(doc)
      }
      return doc
    })
  }

  private resetCaches(): void {
    this.cache.sorted = null
    this.cache.allLikeC4 = null
    this.cache.userDocuments = null
    this.cache.byProject.clear()
  }

  override addDocument(document: LangiumDocument): void {
    if (isLikeC4UserDocument(document)) {
      // Set project ID
      document.likec4ProjectId = this.projectsLookup.ownerProjectId(document)
    }
    this.resetCaches()
    super.addDocument(document)
  }

  override deleteDocument(uri: URI): LangiumDocument | undefined {
    this.resetCaches()
    return super.deleteDocument(uri)
  }

  override deleteDocuments(folder: URI): LangiumDocument[] {
    this.resetCaches()
    return super.deleteDocuments(folder)
  }

  override getDocument(uri: URI): LangiumDocument | undefined {
    const doc = super.getDocument(uri)
    if (isLikeC4UserDocument(doc)) {
      // Set project ID
      doc.likec4ProjectId = this.projectsLookup.ownerProjectId(doc)
    }
    return doc
  }

  /**
   * Returns all documents for a project, including both project documents and documents included by the project.
   */
  projectDocuments(projectId: ProjectId): ReadonlyArray<LikeC4LangiumDocument> {
    return getOrCreate(
      this.cache.byProject,
      projectId,
      () => this.likec4.filter((doc) => this.projectsLookup.isIncluded(projectId, doc)),
    )
  }

  groupedByProject(): Record<ProjectId, NonEmptyReadonlyArray<LikeC4LangiumDocument>> {
    return pipe(
      this.services.workspace.ProjectsManager.all,
      reduce((acc, projectId) => {
        const docs = this.projectDocuments(projectId)
        if (hasAtLeast(docs, 1)) {
          acc[projectId] = docs
        }
        return acc
      }, {} as Record<ProjectId, NonEmptyReadonlyArray<LikeC4LangiumDocument>>),
    )
  }

  /**
   * Reset the project IDs of all documents.
   * Returns the URIs
   */
  resetProjectIds(): URI[] {
    const uris = [] as URI[]
    for (const doc of this.sorted) {
      if (isLikeC4UserDocument(doc)) {
        delete doc.likec4ProjectId
        if (!this.projectsLookup.isExcluded(doc)) {
          uris.push(doc.uri)
        }
      }
    }
    return uris
  }
}
