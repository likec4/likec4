import type { NonEmptyReadonlyArray, ProjectId } from '@likec4/core'
import type { LangiumDocument, Stream, URI } from 'langium'
import type { LikeC4SharedServices } from '../module'
import type { Project } from './Project'
import type { ProjectsManager } from './ProjectsManager'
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

  #projectsManager: ProjectsManager | undefined
  /**
   * Kept here: the documents of a project are asked for every reference,
   * and a service is looked up by name on each access
   */
  protected get projectsManager(): ProjectsManager {
    return this.#projectsManager ??= this.services.workspace.ProjectsManager
  }

  /**
   * Documents sorted by URI (natural hierarchical order), lazily computed.
   * Langium's trie keeps tree order, but model building relies on stable URI order.
   */
  private cache = {
    sorted: null as LangiumDocument[] | null,
    allLikeC4: null as LikeC4LangiumDocument[] | null,
    userDocuments: null as LikeC4LangiumDocument[] | null,
    // By the project and not by its id: a replaced project does not get the documents of the previous one
    byProject: new Map<Project, LikeC4LangiumDocument[]>(),
  }

  /**
   * All documents sorted by URI (natural hierarchical order)
   */
  public get sorted(): readonly LangiumDocument[] {
    return this.cache.sorted ??= this.documentTrie.all().sort(compareByUri)
  }

  /**
   * LikeC4 user documents, including excluded ones, sorted by URI.
   */
  private get likec4(): readonly LikeC4LangiumDocument[] {
    return this.cache.allLikeC4 ??= this.sorted.filter(isLikeC4UserDocument)
  }

  /**
   * Returns all user documents (without excluded documents)
   */
  get userDocuments(): readonly LikeC4LangiumDocument[] {
    return this.cache.userDocuments ??= this.likec4.filter(doc => !this.projectsManager.isExcluded(doc))
  }

  /**
   * Returns all documents, sorted by URI
   */
  override get all(): Stream<LangiumDocument> {
    return stream(this.sorted)
  }

  private resetCaches(): void {
    this.cache.sorted = null
    this.cache.allLikeC4 = null
    this.cache.userDocuments = null
    this.cache.byProject.clear()
  }

  override addDocument(document: LangiumDocument): void {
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

  /**
   * Returns all documents of a project: the ones in its folder and the ones it has in its include paths,
   * see {@link Project.includes}.
   */
  projectDocuments(project: ProjectId | Project): ReadonlyArray<LikeC4LangiumDocument> {
    const key = typeof project === 'string' ? this.projectsManager.projectOfId(project) : project
    return getOrCreate(
      this.cache.byProject,
      key,
      () => this.likec4.filter((doc) => this.projectsManager.isIncluded(key, doc)),
    )
  }

  groupedByProject(): Record<ProjectId, NonEmptyReadonlyArray<LikeC4LangiumDocument>> {
    return pipe(
      this.projectsManager.projects,
      reduce((acc, project) => {
        const docs = this.projectDocuments(project)
        if (hasAtLeast(docs, 1)) {
          acc[project.id] = docs
        }
        return acc
      }, {} as Record<ProjectId, NonEmptyReadonlyArray<LikeC4LangiumDocument>>),
    )
  }
}
