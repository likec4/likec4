import type { IsAny } from 'type-fest'
import type {
  Any,
  Aux,
  AuxFromDump,
  AuxFromLikeC4ModelData,
  ComputedLikeC4ModelData,
  Element,
  ImportedProjectMeta,
  IteratorLike,
  LayoutedLikeC4ModelData,
  LikeC4ModelData,
  LikeC4ModelDump,
  LikeC4Project,
  ModelGlobals,
  ParsedLikeC4ModelData,
  ProjectId,
  Relationship,
  Specification,
  ViewManualLayoutSnapshot,
  WhereOperator,
} from '../types'
import type {
  AnyComputed,
  AnyLayouted,
  AnyParsed,
  AuxComputed,
  AuxLayouted,
  Unknown,
  UnknownComputed,
  UnknownLayouted,
  UnknownParsed,
} from '../types/_aux'
import type {
  DeployedInstanceModel,
  DeploymentElementModel,
  DeploymentNodeModel,
  DeploymentRelationModel,
  NestedElementOfDeployedInstanceModel,
} from './DeploymentElementModel'
import type {
  $ModelData,
  $View,
  $ViewModel,
  ElementOrFqn,
  IncomingFilter,
  OutgoingFilter,
  RelationOrId,
} from './types'
import type { NodeModel } from './view/NodeModel'
import { entries, hasAtLeast, isEmpty, keys, map, pipe, prop, sort, sortBy, values } from 'remeda'
import { LikeC4Styles } from '../styles/LikeC4Styles'
import { _stage, GlobalFqn, isGlobalFqn, isOnStage, whereOperatorAsPredicate } from '../types'
import * as aux from '../types/_aux'
import * as scalar from '../types/scalar'
import {
  type MarkdownRefTitleResolver,
  compareNatural,
  compareNaturalHierarchically,
  ifilter,
  invariant,
  memoizeProp,
  nonNullable,
} from '../utils'
import { ancestorsFqn, commonAncestor, parentFqn, sortParentsFirst } from '../utils/fqn'
import { DefaultMap, LRUMap } from '../utils/mnemonist'
import { LikeC4DeploymentModel } from './DeploymentModel'
import { type ElementsIterator, ElementModel } from './ElementModel'
import { type RelationshipsIterator, RelationshipModel } from './RelationModel'
import { getId, getViewFolderPath, normalizeViewPath, splitViewFolderPath, VIEW_FOLDERS_SEPARATOR } from './utils'
import { LikeC4ViewModel } from './view/LikeC4ViewModel'
import { LikeC4ViewsFolder } from './view/LikeC4ViewsFolder'

const GlobalsTag = Symbol.for('globals')
const ProjectTag = Symbol.for('project')
const StylesTag = Symbol.for('styles')
const TagsFromSpecificationTag = Symbol.for('tagsFromSpecification')
const TagsSortedByUsageTag = Symbol.for('tagsSortedByUsage')
const TagsTag = Symbol.for('tags')

export class LikeC4Model<A extends Any = Any> {
  /**
   * Don't use in runtime, only for type inference
   */
  readonly Aux!: A

  protected readonly _elements = new Map<aux.Fqn<A>, ElementModel<A>>()
  // Parent element for given FQN
  protected readonly _parents = new Map<aux.Fqn<A>, ElementModel<A>>()
  // Children elements for given FQN
  protected readonly _children = new DefaultMap<aux.Fqn<A>, Set<ElementModel<A>>>(() => new Set())

  protected readonly _rootElements = new Set<ElementModel<A>>()

  protected readonly _relations = new Map<scalar.RelationId, RelationshipModel<A>>()

  // Incoming to an element or its descendants
  protected readonly _incoming = new DefaultMap<aux.Fqn<A>, Set<RelationshipModel<A>>>(() => new Set())

  // Outgoing from an element or its descendants
  protected readonly _outgoing = new DefaultMap<aux.Fqn<A>, Set<RelationshipModel<A>>>(() => new Set())

  // Relationships inside the element, among descendants
  protected readonly _internal = new DefaultMap<aux.Fqn<A>, Set<RelationshipModel<A>>>(() => new Set())

  protected readonly _views = new Map<aux.ViewId<A>, LikeC4ViewModel<A>>()

  protected readonly _rootViewFolder: LikeC4ViewsFolder<A>
  protected readonly _viewFolders = new Map<string, LikeC4ViewsFolder<A>>()

  protected readonly _viewFolderItems = new DefaultMap<
    string,
    Set<LikeC4ViewsFolder<A> | LikeC4ViewModel<A>>
  >(() => new Set())

  protected readonly _allTags = new DefaultMap<
    aux.Tag<A>,
    Set<ElementModel<A> | RelationshipModel<A> | LikeC4ViewModel<A>>
  >(() => new Set())

  /**
   * Resolves the text of a ref in Markdown (`[[fqn]]`, `[[view:id]]`) against this model:
   * the element title, or the view title (or id).
   * Returns null if the target is not found, or the namespace is unknown.
   *
   * Bound to the model, so it can be passed as a callback.
   * Descriptions, summaries and notes of model, view, node and edge models resolve refs with it.
   *
   * @example
   * resolveMarkdownRefs(md, model.resolveMarkdownRef)
   */
  public readonly resolveMarkdownRef: MarkdownRefTitleResolver = ref => {
    switch (ref.kind) {
      case 'element': {
        return this._elements.get(ref.target as aux.Fqn<A>)?.title ?? null
      }
      case 'view': {
        return this._views.get(ref.target as aux.ViewId<A>)?.titleOrId ?? null
      }
      default: {
        return null
      }
    }
  }

  static fromParsed<T extends AnyParsed>(model: ParsedLikeC4ModelData<T>): LikeC4Model<T> {
    return new LikeC4Model(model)
  }

  private static instances = new LRUMap<object, LikeC4Model<any>>(100)

  /**
   * Creates a new LikeC4Model instance from the provided model data.
   * Model with parsed data will not have views, as they must be computed
   * (this model is used for computing views)
   *
   * @typeParam M - Type parameter constrained to AnyLikeC4Model
   * @param model - The model data to create a LikeC4Model from
   * @returns A new LikeC4Model instance with the type derived from the input model
   */

  static create<T extends AnyParsed>(model: ParsedLikeC4ModelData<T>): LikeC4Model<T>
  static create<T extends AnyComputed>(model: ComputedLikeC4ModelData<T>): LikeC4Model<T>
  static create<T extends AnyLayouted>(model: LayoutedLikeC4ModelData<T>): LikeC4Model<T>
  static create<T extends Any>(model: ParsedLikeC4ModelData<T>): LikeC4Model.Parsed<T>
  static create<T extends Any>(model: ComputedLikeC4ModelData<T>): LikeC4Model.Computed<T>
  static create<T extends Any>(model: LayoutedLikeC4ModelData<T>): LikeC4Model.Layouted<T>
  static create<M extends LikeC4ModelData<any>>(model: M): LikeC4Model<AuxFromLikeC4ModelData<M>>
  static create<T extends Any>(model: $ModelData<T>): LikeC4Model<T>
  static create<T extends Any>(model: $ModelData<T>): LikeC4Model<T> {
    let instance = this.instances.get(model)
    if (!instance) {
      instance = new LikeC4Model(model)
      this.instances.set(model, instance)
    }
    return instance
  }

  /**
   * Creates a new LikeC4Model instance and infers types from a model dump.\
   * Model dump expected to be computed or layouted.
   *
   * @typeParam D - A constant type parameter extending LikeC4ModelDump
   * @param dump - The model dump to create the instance from
   * @returns A  new LikeC4Model instance with types inferred from the dump
   */
  static fromDump<const D extends LikeC4ModelDump>(dump: D): LikeC4Model<AuxFromDump<D>> {
    const {
      _stage: stage = 'layouted',
      projectId = 'unknown',
      project,
      globals,
      imports,
      importedProjects,
      deployments,
      views,
      relations,
      elements,
      specification,
    } = dump
    return new LikeC4Model({
      [_stage]: stage as 'layouted',
      projectId,
      project,
      globals: {
        predicates: globals?.predicates ?? {},
        dynamicPredicates: globals?.dynamicPredicates ?? {},
        styles: globals?.styles ?? {},
      },
      imports: imports ?? {},
      ...(importedProjects && { importedProjects }),
      deployments: {
        elements: deployments?.elements ?? {},
        relations: deployments?.relations ?? {},
      },
      views: views ?? {},
      relations: relations ?? {},
      elements: elements ?? {},
      specification,
    } as any)
  }

  public readonly deployment: LikeC4DeploymentModel<A>
  public readonly $data: $ModelData<A>

  constructor($data: $ModelData<A>) {
    this.$data = $data
    for (const [, element] of entries($data.elements)) {
      const el = this.addElement(element)
      for (const tag of el.tags) {
        this._allTags.get(tag).add(el)
      }
    }
    for (const [projectId, elements] of entries($data.imports ?? {})) {
      for (const element of sortParentsFirst(elements)) {
        const el = this.addImportedElement(projectId as unknown as ProjectId<A>, element)
        for (const tag of el.tags) {
          this._allTags.get(tag).add(el)
        }
      }
    }
    for (const relation of values($data.relations)) {
      const el = this.addRelation(relation)
      for (const tag of el.tags) {
        this._allTags.get(tag).add(el)
      }
    }

    this.deployment = new LikeC4DeploymentModel(this)

    if (isOnStage($data, 'computed') || isOnStage($data, 'layouted')) {
      const compare = compareNaturalHierarchically(VIEW_FOLDERS_SEPARATOR)
      const compareViews = (a: { view: $View<A>; folderPath: string }, b: { view: $View<A>; folderPath: string }) => {
        const folder = compare(a.folderPath, b.folderPath)
        if (folder !== 0) {
          return folder
        }
        const aOrder = a.view.order
        const bOrder = b.view.order
        if (aOrder === bOrder) {
          return 0
        }
        if (aOrder === undefined) {
          return 1
        }
        if (bOrder === undefined) {
          return -1
        }
        return aOrder - bOrder
      }

      const views = pipe(
        values($data.views as Record<string, $View<A>>),
        map(view => ({
          view,
          path: normalizeViewPath(view.title ?? view.id),
          folderPath: view.title && getViewFolderPath(view.title) || '',
        })),
        sort(compareViews),
      )

      const getOrCreateFolder = (path: string) => {
        let folder = this._viewFolders.get(path)
        if (!folder) {
          const segments = splitViewFolderPath(path)
          invariant(hasAtLeast(segments, 1), `View group path "${path}" must have at least one element`)
          let defaultView
          // Root group has "index" as default view
          if (path === '') {
            defaultView = views.find(view => view.view.id === 'index')
          } else {
            defaultView = views.find(view => view.path === path)
          }
          folder = new LikeC4ViewsFolder(this, segments, defaultView?.view.id)
          this._viewFolders.set(path, folder)
        }
        return folder
      }

      this._rootViewFolder = getOrCreateFolder('')

      // Process view groups
      // Sort in natural order to preserve hierarchy
      for (const { folderPath } of views) {
        if (this._viewFolders.has(folderPath)) {
          continue
        }
        // Create groups for each segment of the path
        splitViewFolderPath(folderPath).reduce((segments, segment) => {
          const parent = segments.join(VIEW_FOLDERS_SEPARATOR)
          const path = isEmpty(parent) ? segment : parent + VIEW_FOLDERS_SEPARATOR + segment

          const folder = getOrCreateFolder(path)
          this._viewFolderItems.get(parent).add(folder)

          segments.push(segment)
          return segments
        }, [] as string[])
      }

      for (const { view, folderPath } of views) {
        const vm = new LikeC4ViewModel(
          this,
          getOrCreateFolder(folderPath),
          view,
          $data.manualLayouts?.[view.id],
        )
        this._viewFolderItems.get(folderPath).add(vm)
        this._views.set(view.id, vm)
        for (const tag of vm.tags) {
          this._allTags.get(tag).add(vm)
        }
      }
    } else {
      // Model is not computed or layouted, but we still need to create root folder
      this._rootViewFolder = new LikeC4ViewsFolder(this, [''], undefined)
      this._viewFolders.set(this._rootViewFolder.path, this._rootViewFolder)
    }
  }

  /**
   * Type narrows the model to the parsed stage.
   * This is useful for tests
   */
  get asParsed(): LikeC4Model.Parsed<A> {
    return this as any
  }
  /**
   * Type narrows the model to the layouted stage.
   * This is useful for tests
   */
  get asComputed(): LikeC4Model.Computed<A> {
    return this as any
  }
  /**
   * Type narrows the model to the layouted stage.
   * This is useful for tests
   */
  get asLayouted(): LikeC4Model.Layouted<A> {
    return this as any
  }

  /**
   * Returns the styles configuration for the project.
   */
  get $styles(): LikeC4Styles {
    return memoizeProp(
      this,
      StylesTag,
      () =>
        LikeC4Styles.from(
          this.project.styles,
          this.specification.customColors,
        ),
    )
  }

  /**
   * Type guard the model to the parsed stage.
   */
  public isParsed(this: LikeC4Model<any>): this is LikeC4Model.Parsed<A> {
    return this.stage === 'parsed'
  }
  /**
   * Type guard the model to the layouted stage.
   */
  public isLayouted(this: LikeC4Model<any>): this is LikeC4Model.Layouted<A> {
    return this.stage === 'layouted'
  }
  /**
   * Type guard the model to the computed stage.
   */
  public isComputed(this: LikeC4Model<any>): this is LikeC4Model.Computed<A> {
    return this.stage === 'computed'
  }

  /**
   * Keeping here for backward compatibility
   * @deprecated use {@link $data}
   */
  get $model(): $ModelData<A> {
    return this.$data
  }

  get stage(): aux.Stage<A> {
    return this.$data[_stage] as aux.Stage<A>
  }

  /**
   * Returns the Project ID associated with the model.
   * If the project ID is not defined in the model, it returns "default".
   */
  get projectId(): aux.StrictProjectId<A> {
    return this.$data.projectId ?? 'default' as any
  }

  /**
   * Returns the project associated with the model.
   * If the project is not defined in the model, it returns a default project with the ID "default".
   */
  get project(): LikeC4Project {
    return this.$data.project ?? memoizeProp(this, ProjectTag, () => ({
      id: this.projectId as unknown as scalar.ProjectId,
      styles: {},
      manualLayouts: {},
    }))
  }

  /**
   * Returns metadata of the project imported under the given name
   * (the name used by this model in `import ... from 'name'`, i.e. the key of `imports`).
   *
   * The import name may differ from the id of the imported project:
   * a workspace project can be imported under another name, or the import may point
   * to an external project (a dependency declared in the project config).
   *
   * Returns `null` if the model has no metadata for this name
   * (e.g. the model was produced without import metadata, or nothing is imported under this name).
   *
   * @param importName - name of the import, as written by this model (without `@`)
   */
  public findImportedProject(importName: string): ImportedProjectMeta | null {
    const importedProjects = this.$data.importedProjects
    if (!importedProjects || !Object.hasOwn(importedProjects, importName)) {
      return null
    }
    return importedProjects[importName as scalar.ProjectId] ?? null
  }

  get specification(): Specification<A> {
    return this.$data.specification
  }

  get globals(): ModelGlobals<A> {
    return memoizeProp(this, GlobalsTag, (): ModelGlobals<A> => ({
      predicates: {
        ...this.$data.globals?.predicates,
      },
      dynamicPredicates: {
        ...this.$data.globals?.dynamicPredicates,
      },
      styles: {
        ...this.$data.globals?.styles,
      },
    }))
  }

  /**
   * Returns true if the model has manual layouts
   * You can access manual layouts via {@link $data.manualLayouts}
   */
  hasManualLayouts(): this is typeof this & { $data: { manualLayouts: {} } } {
    return 'manualLayouts' in this.$data && Object.keys(this.$data.manualLayouts).length > 0
  }

  /**
   * Returns the element with the given FQN.
   *
   * @throws Error if element is not found\
   * Use {@link findElement} if you don't want to throw an error
   *
   * @note Method is type-safe for typed model

   * @example
   * model.element('cloud.frontend')
   * // or object with id property of scalar.Fqn
   * model.element({
   *   id: 'dashboard',
   * })
   */
  public element(el: aux.ElementId<A> | { id: aux.Fqn<A> }): ElementModel<A> {
    if (el instanceof ElementModel) {
      return el
    }
    const id = getId(el)
    return nonNullable(this._elements.get(id), `Element ${id} not found`)
  }

  /**
   * Returns the element with the given FQN.
   *
   * @returns Element if found, null otherwise
   * @note Method is not type-safe as {@link element}
   *
   * @example
   * model.findElement('cloud.frontend')
   */
  public findElement<Id extends aux.LooseElementId<A>>(id: Id | { id: Id }): ElementModel<A> | null {
    const idValue = typeof id === 'string' ? id : id.id
    return this._elements.get(idValue as unknown as aux.Fqn<A>) ?? null
  }

  /**
   * Returns the root elements of the model.
   */
  public roots(): ElementsIterator<A> {
    return this._rootElements.values()
  }

  /**
   * Returns all elements in the model.
   */
  public elements(): ElementsIterator<A> {
    return this._elements.values()
  }

  /**
   * Returns all relationships in the model.
   */
  public relationships(): RelationshipsIterator<A> {
    return this._relations.values()
  }

  /**
   * Returns a specific relationship by its ID.
   * If the relationship is not found in the model, it will be searched in the deployment model.
   * Search can be limited to the model or deployment model only.
   */
  public relationship(rel: RelationOrId, type: 'model'): RelationshipModel<A>
  public relationship(rel: RelationOrId, type: 'deployment'): DeploymentRelationModel<A>
  public relationship(
    rel: scalar.RelationId,
    type?: 'model' | 'deployment',
  ): RelationshipModel<A> | DeploymentRelationModel<A>
  public relationship(
    rel: scalar.RelationId,
    type: 'model' | 'deployment' | undefined,
  ): RelationshipModel<A> | DeploymentRelationModel<A> {
    if (type === 'deployment') {
      return this.deployment.relationship(rel)
    }
    const id = getId(rel)
    let model = this._relations.get(id) ?? null
    if (model || type === 'model') {
      return nonNullable(model, `Model relation ${id} not found`)
    }
    // We did not find the relation in the model, let's search in the deployment
    return nonNullable(this.deployment.findRelationship(id), `No model/deployment relation ${id} not found`)
  }

  public findRelationship(id: string, type: 'model'): RelationshipModel<A> | null
  public findRelationship(id: string, type: 'deployment'): DeploymentRelationModel<A> | null
  public findRelationship(
    id: string,
    type?: 'model' | 'deployment',
  ): RelationshipModel<A> | DeploymentRelationModel<A> | null
  public findRelationship(
    id: string,
    type: 'model' | 'deployment' | undefined,
  ): RelationshipModel<A> | DeploymentRelationModel<A> | null {
    if (type === 'deployment') {
      return this.deployment.findRelationship(id)
    }
    let model = this._relations.get(getId(id)) ?? null
    if (model || type === 'model') {
      return model
    }
    return this.deployment.findRelationship(id)
  }

  /**
   * Returns all views in the model.
   */
  public views(): IteratorLike<LikeC4ViewModel<A, $View<A>>> {
    return this._views.values()
  }

  /**
   * Returns a specific view by its ID.
   * @note Method is type-safe for typed model
   * @throws Error if view is not found\
   * Use {@link findView} if you don't want to throw an error
   *
   * @example
   * model.view('index')
   * // or object with id property of scalar.ViewId
   * model.view({
   *   id: 'index',
   * })
   */
  public view(viewId: aux.ViewId<A> | { id: scalar.ViewId<aux.ViewId<A>> }): $ViewModel<A> {
    const id = getId(viewId)
    return nonNullable(this._views.get(id), `View ${id} not found`) as $ViewModel<A>
  }

  /**
   * Returns a specific view by its ID.
   * @note Method is not type-safe as {@link view}
   *
   * @example
   * model.findView('index')
   */
  public findView(viewId: aux.LooseViewId<A>): $ViewModel<A> | null {
    return this._views.get(viewId as aux.ViewId<A>) as $ViewModel<A> ?? null
  }

  /**
   * Returns manual layout snapshot for given view ID, if any.
   */
  public findManualLayout(viewId: aux.LooseViewId<A>): ViewManualLayoutSnapshot | null {
    // manualLayouts available in computed/layouted models
    if ('manualLayouts' in this.$data) {
      const view = this.$data.manualLayouts?.[viewId as scalar.ViewId]
      return view ?? null
    }
    return null
  }

  /**
   * Returns a view folder by its path.
   * Path is extracted from the view title, e.g. "Group 1/Group 2/View" -> "Group 1/Group 2"
   * @throws Error if view folder is not found.
   * @see {@link findViewFolder} for a non-throwing version.
   */
  public viewFolder(path: string): LikeC4ViewsFolder<A> {
    return nonNullable(this._viewFolders.get(path), `View folder "${path}" not found`)
  }

  /**
   * Returns a view folder by its path.
   * Path is extracted from the view title, e.g. "Group 1/Group 2/View" -> "Group 1/Group 2"
   * Returns null if view folder is not found.
   * @see {@link viewFolder} for a strict (but throwing) version.
   */
  public findViewFolder(path: string): LikeC4ViewsFolder<A> | null {
    return this._viewFolders.get(path) ?? null
  }

  /**
   * Root folder is a special one with an empty path and used only for internal purposes.
   * It is not visible to the user and should be used only to get top-level folders and views.
   */
  get rootViewFolder(): LikeC4ViewsFolder<A> {
    return this._rootViewFolder
  }

  /**
   * Whether the model has any view folders.
   */
  get hasViewFolders(): boolean {
    // Root view folder is always present
    return this._viewFolders.size > 1
  }

  /**
   * Returns all children of a view folder.
   * Path is extracted from the view title, e.g. "Group 1/Group 2/View" -> "Group 1/Group 2"
   *
   * @throws Error if view folder is not found.
   */
  public viewFolderItems(path: string): ReadonlySet<LikeC4ViewsFolder<A> | LikeC4ViewModel<A>> {
    invariant(this._viewFolders.has(path), `View folder ${path} not found`)
    return this._viewFolderItems.get(path)
  }

  /**
   * Returns the parent element of given element.
   * @see ancestors
   */
  public parent(element: ElementOrFqn<A>): ElementModel<A> | null {
    const id = getId(element)
    return this._parents.get(id) || null
  }

  /**
   * Get all children of the element (only direct children),
   * @see descendants
   */
  public children(element: ElementOrFqn<A>): ReadonlySet<ElementModel<A>> {
    const id = getId(element)
    return this._children.get(id)
  }

  /**
   * Get all sibling (i.e. same parent)
   */
  public *siblings(element: ElementOrFqn<A>): ElementsIterator<A> {
    const id = getId(element)
    const parent = this._parents.get(id)
    const siblings = parent ? this._children.get(parent.id).values() : this.roots()
    for (const sibling of siblings) {
      if (sibling.id !== id) {
        yield sibling
      }
    }
    return
  }

  /**
   * Get all ancestor elements (i.e. parent, parent’s parent, etc.)
   * (from closest to root)
   */
  public *ancestors(element: ElementOrFqn<A>): ElementsIterator<A> {
    let id = getId(element)
    let parent
    while ((parent = this._parents.get(id))) {
      yield parent
      id = parent.id
    }
    return
  }

  /**
   * Get all descendant elements (i.e. children, children’s children, etc.)
   */
  public *descendants(element: ElementOrFqn<A>): ElementsIterator<A> {
    for (const child of this.children(element)) {
      yield child
      yield* this.descendants(child.id)
    }
    return
  }

  /**
   * Incoming relationships to the element and its descendants
   * @see incomers
   */
  public *incoming(
    element: ElementOrFqn<A>,
    filter: IncomingFilter = 'all',
  ): RelationshipsIterator<A> {
    const id = getId(element)
    for (const rel of this._incoming.get(id)) {
      switch (true) {
        case filter === 'all':
        case filter === 'direct' && rel.target.id === id:
        case filter === 'to-descendants' && rel.target.id !== id:
          yield rel
          break
      }
    }
    return
  }

  /**
   * Outgoing relationships from the element and its descendants
   * @see outgoers
   */
  public *outgoing(
    element: ElementOrFqn<A>,
    filter: OutgoingFilter = 'all',
  ): RelationshipsIterator<A> {
    const id = getId(element)
    for (const rel of this._outgoing.get(id)) {
      switch (true) {
        case filter === 'all':
        case filter === 'direct' && rel.source.id === id:
        case filter === 'from-descendants' && rel.source.id !== id:
          yield rel
          break
      }
    }
    return
  }

  /**
   * Returns array of used tags, sorted naturally.\
   * Use {@link tagsFromSpecification} to get all defined tags
   */
  get tags(): aux.Tags<A> {
    return memoizeProp(this, TagsTag, () => sort([...this._allTags.keys()], compareNatural))
  }

  /**
   * Returns all tags defined in the specification, sorted naturally.
   */
  get tagsFromSpecification(): aux.Tags<A> {
    return memoizeProp(this, TagsFromSpecificationTag, () =>
      pipe(
        keys(this.specification.tags) as aux.Tag<A>[],
        sort(compareNatural),
      ))
  }

  /**
   * Returns all tags used in the model, sorted by usage count (descending).
   */
  get tagsSortedByUsage(): ReadonlyArray<{
    tag: aux.Tag<A>
    count: number
    tagged: ReadonlySet<ElementModel<A> | RelationshipModel<A> | LikeC4ViewModel<A>>
  }> {
    return memoizeProp(this, TagsSortedByUsageTag, () =>
      pipe(
        [...this._allTags.entries()],
        map(([tag, tagged]) => ({
          tag,
          count: tagged.size,
          tagged,
        })),
        sort((a, b) => compareNatural(a.tag, b.tag)),
        sortBy(
          [prop('count'), 'desc'],
        ),
      ))
  }

  /**
   * Returns all elements, relationships and views marked with the given tag.
   */
  public findByTag(tag: aux.Tag<A>): IteratorLike<ElementModel<A> | RelationshipModel<A> | LikeC4ViewModel<A, $View<A>>>
  public findByTag(tag: aux.Tag<A>, type: 'elements'): IteratorLike<ElementModel<A>>
  public findByTag(tag: aux.Tag<A>, type: 'views'): IteratorLike<LikeC4ViewModel<A, $View<A>>>
  public findByTag(tag: aux.Tag<A>, type: 'relationships'): IteratorLike<RelationshipModel<A>>
  public findByTag(
    tag: aux.Tag<A>,
    type?: 'elements' | 'views' | 'relationships' | undefined,
  ) {
    return ifilter(this._allTags.get(tag), (el) => {
      if (type === 'elements') {
        return el instanceof ElementModel
      }
      if (type === 'views') {
        return el instanceof LikeC4ViewModel
      }
      if (type === 'relationships') {
        return el instanceof RelationshipModel
      }
      return true
    })
  }

  /**
   * Returns all elements of the given kind.
   */
  public *elementsOfKind(kind: aux.ElementKind<A>): IteratorLike<ElementModel<A>> {
    for (const el of this._elements.values()) {
      if (el.kind === kind) {
        yield el
      }
    }
    return
  }

  /**
   * Returns all elements that match the given where operator.
   *
   * @example
   * ```ts
   * model.where({
   *   and: [
   *     { kind: 'component' },
   *     {
   *       or: [
   *         { tag: 'old' },
   *         { tag: { neq: 'new' } },
   *       ],
   *     },
   *   ],
   * })
   * ```
   */
  public *elementsWhere(where: WhereOperator<A>): IteratorLike<ElementModel<A>> {
    const predicate = whereOperatorAsPredicate(where)
    for (const el of this._elements.values()) {
      if (predicate(el)) {
        yield el
      }
    }
    return
  }

  /**
   * Returns all **model** relationships that match the given where operator.
   *
   * @example
   * ```ts
   * model.relationshipsWhere({
   *   and: [
   *     { kind: 'uses' },
   *     {
   *       or: [
   *         { tag: 'old' },
   *         { tag: { neq: 'new' } },
   *       ],
   *     },
   *   ],
   * })
   * ```
   */
  public *relationshipsWhere(where: WhereOperator<A>): IteratorLike<RelationshipModel<A>> {
    const predicate = whereOperatorAsPredicate(where)
    for (const rel of this._relations.values()) {
      if (predicate(rel)) {
        yield rel
      }
    }
    return
  }

  private addElement(element: Element<A>) {
    if (this._elements.has(element.id)) {
      throw new Error(`Element ${element.id} already exists`)
    }
    const el = new ElementModel(this, Object.freeze(element))
    this._elements.set(el.id, el)
    const parentId = parentFqn(el.id)
    if (parentId) {
      invariant(this._elements.has(parentId), `Parent ${parentId} of ${el.id} not found`)
      this._parents.set(el.id, this.element(parentId))
      this._children.get(parentId).add(el)
    } else {
      this._rootElements.add(el)
    }
    return el
  }

  private addImportedElement(projectId: ProjectId<A>, element: Element<A>) {
    invariant(!isGlobalFqn(element.id), `Imported element already has global FQN`)
    const id = GlobalFqn(projectId, element.id) as unknown as aux.StrictFqn<A>
    if (this._elements.has(id)) {
      throw new Error(`Element ${id} already exists`)
    }
    const el = new ElementModel(
      this,
      Object.freeze({
        ...element,
        tags: this.onlyExistingTags(element.tags),
        id,
      }),
    )
    this._elements.set(el.id, el)
    let parentId = parentFqn(el.id)
    while (parentId) {
      // For imported elements - id has format `@projectId.fqn`
      // We need to exclude `@projectId` from the parentId
      if (parentId.includes('.') && this._elements.has(parentId)) {
        this._parents.set(el.id, this.element(parentId))
        this._children.get(parentId).add(el)
        return el
      }
      parentId = parentFqn(parentId)
    }
    this._rootElements.add(el)
    return el
  }

  private addRelation(relation: Relationship<A>) {
    if (this._relations.has(relation.id)) {
      throw new Error(`Relation ${relation.id} already exists`)
    }
    const rel = new RelationshipModel(
      this,
      Object.freeze(relation),
    )
    const { source, target } = rel
    this._relations.set(rel.id, rel)
    this._incoming.get(target.id).add(rel)
    this._outgoing.get(source.id).add(rel)

    const relParent = commonAncestor(source.id, target.id)
    // Process internal relationships
    if (relParent) {
      for (const ancestor of [relParent, ...ancestorsFqn(relParent)]) {
        this._internal.get(ancestor).add(rel)
      }
    }
    // Process source hierarchy
    for (const sourceAncestor of ancestorsFqn(source.id)) {
      if (sourceAncestor === relParent) {
        break
      }
      this._outgoing.get(sourceAncestor).add(rel)
    }
    // Process target hierarchy
    for (const targetAncestor of ancestorsFqn(target.id)) {
      if (targetAncestor === relParent) {
        break
      }
      this._incoming.get(targetAncestor).add(rel)
    }
    return rel
  }

  /**
   * Imported elements can have tags that are not defined in the specification.
   * This method filters out such tags.
   */
  private onlyExistingTags(tags: aux.Tags<A> | null | undefined): aux.Tags<A> {
    if (!tags || tags.length === 0) {
      return []
    }
    return tags.filter((tag) => tag in this.$data.specification.tags)
  }
}

/**
 *  When you do not need types in the model
 */
export type AnyLikeC4Model = LikeC4Model<any>

export namespace LikeC4Model {
  export const EMPTY: LikeC4Model<Unknown> = new LikeC4Model<Unknown>({
    _stage: 'computed' as 'computed' | 'layouted',
    projectId: 'default' as never,
    project: { id: 'default' as never },
    specification: {
      elements: {},
      relationships: {},
      deployments: {},
      tags: {},
    },
    globals: {
      predicates: {},
      dynamicPredicates: {},
      styles: {},
    },
    deployments: {
      elements: {},
      relations: {},
    },
    elements: {},
    relations: {},
    views: {},
    imports: {},
  })

  export type Parsed<A = unknown> =
    // dprint-ignore
    IsAny<A> extends true
      ? LikeC4Model<AnyParsed>
      : A extends Aux<any, infer E, infer D, infer V, infer PID, infer Spec>
        ? LikeC4Model<Aux<'parsed', E, D, V, PID, Spec>>
        : LikeC4Model<UnknownParsed>

  export type Computed<A = unknown> =
    // dprint-ignore
    IsAny<A> extends true
      ? LikeC4Model<AnyComputed>
      : A extends Aux<any, infer E, infer D, infer V, infer PID, infer Spec>
        ? LikeC4Model<AuxComputed<E, D, V, PID, Spec>>
        : LikeC4Model<UnknownComputed>

  export type Layouted<A = unknown> =
    // dprint-ignore
    IsAny<A> extends true
      ? LikeC4Model<AnyLayouted>
      : A extends Aux<any, infer E, infer D, infer V, infer PID, infer Spec>
        ? LikeC4Model<AuxLayouted<E, D, V, PID, Spec>>
        : LikeC4Model<UnknownLayouted>

  export type Node<A = Any> = A extends Any ? NodeModel<A> : never
  export type Element<A = Any> = A extends Any ? ElementModel<A> : never
  export type Relationship<A = Any> = A extends Any ? RelationshipModel<A> : never
  export type View<A = Any> = A extends Any ? $ViewModel<A> : never

  export type DeploymentElement<A = Any> = A extends Any ? DeploymentElementModel<A> : never
  export type DeploymentNode<A = Any> = A extends Any ? DeploymentNodeModel<A> : never
  export type DeploymentRelation<A = Any> = A extends Any ? DeploymentRelationModel<A> : never
  export type DeployedInstance<A = Any> = A extends Any ? DeployedInstanceModel<A> : never

  export type DeploymentRelationEndpoint<A = Any> = A extends Any ?
    DeploymentElementModel<A> | NestedElementOfDeployedInstanceModel<A>
    : never

  export type AnyRelation<M = Any> = M extends Any ? RelationshipModel<M> | DeploymentRelationModel<M>
    : never
}
