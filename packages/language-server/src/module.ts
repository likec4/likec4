import type { NonEmptyArray } from '@likec4/core/types'
import type { Module } from 'langium'
import type {
  DefaultSharedModuleContext,
  LangiumServices,
  LangiumSharedServices,
  PartialLangiumServices,
  PartialLangiumSharedServices,
} from 'langium/lsp'
import type {
  FileSystemModuleContext,
  FileSystemProvider,
  FileSystemWatcher,
  LikeC4ManualLayouts,
  LikeC4ManualLayoutsModuleContext,
} from './filesystem'
import type { LikeC4Views, LikeC4ViewsModuleContext } from './views'
import { type GraphvizPort, QueueGraphvizLayoter } from '@likec4/layouts'
import { loggable } from '@likec4/log'
import { DocumentState, inject, WorkspaceCache } from 'langium'
import { createDefaultModule, createDefaultSharedModule, DefaultTextDocumentContentProvider } from 'langium/lsp'
import { LikeC4DocumentationProvider } from './documentation'
import { NoFileSystem, NoLikeC4ManualLayouts, NoopFileSystemProvider } from './filesystem/noop'
import { LikeC4Formatter } from './formatting/LikeC4Formatter'
import {
  LikeC4GeneratedModule,
  LikeC4GeneratedSharedModule,
} from './generated/module'
import { type LikeC4LanguageServices, DefaultLikeC4LanguageServices } from './LikeC4LanguageServices'
import { logger } from './logger'
import {
  LikeC4CodeActionProvider,
  LikeC4CodeLensProvider,
  LikeC4CompletionProvider,
  LikeC4DefinitionProvider,
  LikeC4DocumentHighlightProvider,
  LikeC4DocumentLinkProvider,
  LikeC4DocumentSymbolProvider,
  LikeC4HoverProvider,
  LikeC4RenameProvider,
  LikeC4SemanticTokenProvider,
} from './lsp'
import { LikeC4ExecuteCommandHandler } from './lsp/ExecuteCommandHandler'
import {
  type LikeC4ModelBuilder,
  DefaultLikeC4ModelBuilder,
  DeploymentsIndex,
  FqnIndex,
  LastSeenArtifacts,
  LikeC4DescriptionFiles,
  LikeC4ModelLocator,
  LikeC4ModelParser,
  LikeC4ValueConverter,
} from './model'
import { LikeC4ModelChanges } from './model-change/ModelChanges'
import { LikeC4ModelDiffs, LikeC4ModelEdits, LikeC4RemovalImpact, trackClientCapabilities } from './model-diff'
import {
  LikeC4NameProvider,
  LikeC4ScopeComputation,
  LikeC4ScopeProvider,
} from './references'
import { Rpc } from './Rpc'
import {
  LikeC4DocumentUpdateHandler,
  NodeKindProvider,
  WorkspaceSymbolProvider,
} from './shared'
import { type AnyDisposable, GlobalDisposable } from './utils'
import { LikeC4DocumentValidator, registerValidationChecks } from './validation'
import { DefaultLikeC4Views, WithWasmGraphviz } from './views'
import {
  type Unstorage,
  type UnstorageModuleContext,
  DEPENDENCY_URI_SCHEME,
  DependencyResolver,
  ExternalProjects,
  IndexManager,
  LangiumDocuments,
  LikeC4DocumentBuilder,
  LikeC4WorkspaceManager,
  MemoryUnstorage,
  ProjectsLookup,
  ProjectsManager,
} from './workspace'

export { NoFileSystem, NoLikeC4ManualLayouts } from './filesystem/noop'
export { WithGraphviz, WithWasmGraphviz } from './views'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Constructor<T, Arguments extends unknown[] = any[]> = new(...arguments_: Arguments) => T

interface LikeC4AddedSharedServices {
  lsp: {
    DocumentUpdateHandler: LikeC4DocumentUpdateHandler
    NodeKindProvider: NodeKindProvider
    WorkspaceSymbolProvider: WorkspaceSymbolProvider
    ExecuteCommandHandler: LikeC4ExecuteCommandHandler
  }
  workspace: {
    // WorkspaceCache on Validated state
    Cache: WorkspaceCache<string, any>
    ProjectsManager: ProjectsManager
    /**
     * Facade for document ownership and inclusion (workspace and external projects)
     */
    ProjectsLookup: ProjectsLookup
    /**
     * Registry of external project instances
     */
    ExternalProjects: ExternalProjects
    /**
     * Resolves import names (`from 'name'`) to projects
     */
    DependencyResolver: DependencyResolver
    IndexManager: IndexManager
    LangiumDocuments: LangiumDocuments
    WorkspaceManager: LikeC4WorkspaceManager
    DocumentBuilder: LikeC4DocumentBuilder
    FileSystemProvider: FileSystemProvider
    FileSystemWatcher: FileSystemWatcher
    ManualLayouts: LikeC4ManualLayouts
    Unstorage: Unstorage
    Disposables: GlobalDisposable
    autoDispose: GlobalDisposable['onDispose']
    workspaceCache: <K, V>(state?: DocumentState) => WorkspaceCache<K, V>
  }
}

export type LikeC4SharedServices = LangiumSharedServices & LikeC4AddedSharedServices
/**
 * Workspace settings, known before the workspace is initialized
 */
export interface WorkspaceSettings {
  /**
   * Projects (by id) the consumer works with.
   * The whole workspace is still parsed, for now the filter only picks the default project:
   * if there is a single project, it owns documents outside of every project,
   * and is used when no project is specified.
   */
  includeProjects?: ReadonlyArray<string> | undefined
}

export type WorkspaceSettingsModuleContext = {
  workspaceSettings?: WorkspaceSettings | undefined
}

export type LikeC4SharedModuleContext =
  & Omit<DefaultSharedModuleContext, 'fileSystemProvider'>
  & FileSystemModuleContext
  & LikeC4ManualLayoutsModuleContext
  & UnstorageModuleContext
  & WorkspaceSettingsModuleContext

function createLikeC4SharedModule(context: LikeC4SharedModuleContext): Module<
  LikeC4SharedServices,
  PartialLangiumSharedServices & LikeC4AddedSharedServices
> {
  return ({
    lsp: {
      DocumentUpdateHandler: services => new LikeC4DocumentUpdateHandler(services),
      NodeKindProvider: services => new NodeKindProvider(services),
      WorkspaceSymbolProvider: services => new WorkspaceSymbolProvider(services),
      // Serves documents of external projects (in memory) to the client (`workspace/textDocumentContent`)
      TextDocumentContentProvider: services => new DefaultTextDocumentContentProvider(services, DEPENDENCY_URI_SCHEME),
      ExecuteCommandHandler: services => new LikeC4ExecuteCommandHandler(services),
    },
    workspace: {
      Cache: services => services.workspace.workspaceCache(DocumentState.Validated),
      IndexManager: services => new IndexManager(services),
      LangiumDocuments: services => new LangiumDocuments(services),
      ProjectsManager: services => new ProjectsManager(services, context.workspaceSettings),
      ProjectsLookup: services => new ProjectsLookup(services),
      ExternalProjects: services => new ExternalProjects(services),
      DependencyResolver: services => new DependencyResolver(services),
      WorkspaceManager: services => new LikeC4WorkspaceManager(services),
      DocumentBuilder: services => new LikeC4DocumentBuilder(services),
      FileSystemProvider: services => context.fileSystemProvider(services),
      FileSystemWatcher: services => context.fileSystemWatcher(services),
      ManualLayouts: services => context.manualLayouts(services),
      Unstorage: services => services.workspace.autoDispose(context.unstorage(services)),
      Disposables: () => new GlobalDisposable(),
      autoDispose: (services) => (...disposables: NonEmptyArray<AnyDisposable>) => {
        return services.workspace.Disposables.onDispose(...disposables as any)
      },
      workspaceCache: services => <K, V>(state?: DocumentState) => {
        return services.workspace.autoDispose(
          new WorkspaceCache<K, V>(services, state),
        )
      },
    },
  })
}

/**
 * Declaration of custom services - add your own service classes here.
 */
export interface LikeC4AddedServices {
  documentation: {
    DocumentationProvider: LikeC4DocumentationProvider
  }
  validation: {
    DocumentValidator: LikeC4DocumentValidator
  }
  Rpc: Rpc
  likec4: {
    DescriptionFiles: LikeC4DescriptionFiles
    LanguageServices: LikeC4LanguageServices
    Views: LikeC4Views
    Graphviz: GraphvizPort
    Layouter: QueueGraphvizLayoter
    DeploymentsIndex: DeploymentsIndex
    FqnIndex: FqnIndex
    ModelParser: LikeC4ModelParser
    ModelBuilder: LikeC4ModelBuilder
    ModelLocator: LikeC4ModelLocator
    ModelChanges: LikeC4ModelChanges
    ModelDiffs: LikeC4ModelDiffs
    ModelEdits: LikeC4ModelEdits
    RemovalImpact: LikeC4RemovalImpact
    LastSeen: LastSeenArtifacts
  }
  lsp: {
    RenameProvider: LikeC4RenameProvider
    CompletionProvider: LikeC4CompletionProvider
    DefinitionProvider: LikeC4DefinitionProvider
    DocumentHighlightProvider: LikeC4DocumentHighlightProvider
    DocumentSymbolProvider: LikeC4DocumentSymbolProvider
    SemanticTokenProvider: LikeC4SemanticTokenProvider
    HoverProvider: LikeC4HoverProvider
    CodeLensProvider: LikeC4CodeLensProvider
    DocumentLinkProvider: LikeC4DocumentLinkProvider
    Formatter: LikeC4Formatter
    CodeActionProvider: LikeC4CodeActionProvider
  }
  references: {
    NameProvider: LikeC4NameProvider
    ScopeComputation: LikeC4ScopeComputation
    ScopeProvider: LikeC4ScopeProvider
  }
  shared?: LikeC4SharedServices
  parser: {
    ValueConverter: LikeC4ValueConverter
  }
}

export type LikeC4Services = LangiumServices & LikeC4AddedServices

export type LikeC4ServicesContext = LikeC4ViewsModuleContext

function bind<T>(Type: Constructor<T, [LikeC4Services]>) {
  return (services: LikeC4Services) => new Type(services)
}

/**
 * Most probably you don't need to use this function directly.
 * Use {@link createLanguageServices} instead.
 * @internal
 */
export function createLikeC4Module(
  context: LikeC4ServicesContext,
): Module<LikeC4Services, PartialLangiumServices & LikeC4AddedServices> {
  return ({
    documentation: {
      DocumentationProvider: bind(LikeC4DocumentationProvider),
    },
    validation: {
      DocumentValidator: bind(LikeC4DocumentValidator),
    },
    Rpc: bind(Rpc),
    likec4: {
      DescriptionFiles: bind(LikeC4DescriptionFiles),
      LanguageServices: bind(DefaultLikeC4LanguageServices),
      Graphviz: (services: LikeC4Services) => context.graphviz(services),
      Layouter: (services: LikeC4Services) => {
        return services.shared.workspace.autoDispose(
          new QueueGraphvizLayoter({
            graphviz: services.likec4.Graphviz,
          }),
        )
      },
      Views: bind(DefaultLikeC4Views),
      DeploymentsIndex: bind(DeploymentsIndex),
      ModelChanges: bind(LikeC4ModelChanges),
      FqnIndex: bind(FqnIndex),
      ModelParser: bind(LikeC4ModelParser),
      ModelBuilder: bind(DefaultLikeC4ModelBuilder),
      ModelLocator: bind(LikeC4ModelLocator),
      ModelDiffs: bind(LikeC4ModelDiffs),
      ModelEdits: bind(LikeC4ModelEdits),
      RemovalImpact: bind(LikeC4RemovalImpact),
      LastSeen: bind(LastSeenArtifacts),
    },
    lsp: {
      RenameProvider: bind(LikeC4RenameProvider),
      CompletionProvider: bind(LikeC4CompletionProvider),
      DefinitionProvider: bind(LikeC4DefinitionProvider),
      DocumentHighlightProvider: bind(LikeC4DocumentHighlightProvider),
      DocumentSymbolProvider: bind(LikeC4DocumentSymbolProvider),
      SemanticTokenProvider: bind(LikeC4SemanticTokenProvider),
      HoverProvider: bind(LikeC4HoverProvider),
      CodeLensProvider: bind(LikeC4CodeLensProvider),
      DocumentLinkProvider: bind(LikeC4DocumentLinkProvider),
      Formatter: bind(LikeC4Formatter),
      CodeActionProvider: bind(LikeC4CodeActionProvider),
    },
    references: {
      NameProvider: bind(LikeC4NameProvider),
      ScopeComputation: bind(LikeC4ScopeComputation),
      ScopeProvider: bind(LikeC4ScopeProvider),
    },
    parser: {
      ValueConverter: bind(LikeC4ValueConverter),
    },
  })
}

export type LanguageServicesContext = LikeC4SharedModuleContext & LikeC4ServicesContext

/**
 * Create and initialize likec4 language services with the given context
 * @example
 * ```ts
 * const { shared, likec4 } = createLanguageServices({
 *   ...WithFileSystem(enableWatcher = true),
 *   ...WithLikeC4ManualLayouts(),
 * });
 * ```
 *
 * It is possible to extend/override the context with additional modules
 * See Langium documentation for more details (or at the CliContext in packages/likec4/src/language/module.ts).
 */
export function createLanguageServices(): { shared: LikeC4SharedServices; likec4: LikeC4Services }
export function createLanguageServices(
  context: Partial<LanguageServicesContext>,
): { shared: LikeC4SharedServices; likec4: LikeC4Services }
export function createLanguageServices(
  context: Partial<LanguageServicesContext>,
): { shared: LikeC4SharedServices; likec4: LikeC4Services }
export function createLanguageServices<I1, I extends I1 & LikeC4Services>(
  context: Partial<LanguageServicesContext>,
  module: Module<I, I1> | undefined,
): { shared: LikeC4SharedServices; likec4: I }
export function createLanguageServices<I1, I2, I extends I1 & I2 & LikeC4Services>(
  context: Partial<LanguageServicesContext>,
  module: Module<I, I1>,
  module2: Module<I, I2>,
): { shared: LikeC4SharedServices; likec4: I }
export function createLanguageServices<I1, I2, I3, I extends I1 & I2 & I3 & LikeC4Services>(
  context: Partial<LanguageServicesContext>,
  module: Module<I, I1>,
  module2: Module<I, I2>,
  module3: Module<I, I3>,
): { shared: LikeC4SharedServices; likec4: I }
export function createLanguageServices<I1, I2, I3, I extends I1 & I2 & I3 & LikeC4Services>(
  context: Partial<LanguageServicesContext> = {},
  module?: Module<I, I1>,
  module2?: Module<I, I2>,
  module3?: Module<I, I3>,
): { shared: LikeC4SharedServices; likec4: I } {
  const shared = createSharedServices(context)
  const modules = [
    createDefaultModule({ shared }),
    LikeC4GeneratedModule,
    createLikeC4Module({
      ...NoFileSystem,
      ...NoLikeC4ManualLayouts,
      ...WithWasmGraphviz,
      ...context,
    }),
    module,
    module2,
    module3,
  ].reduce(_merge, {}) as unknown as Module<I>

  const likec4 = inject(modules)
  shared.ServiceRegistry.register(likec4)
  registerValidationChecks(likec4)

  if (!context.connection) {
    // We don't run inside a language server
    // Therefore, initialize the configuration provider instantly
    void shared.workspace.ConfigurationProvider.initialized({})
  } else {
    trackClientCapabilities(shared)
    shared.workspace.WorkspaceManager.ready.then(() => likec4.Rpc.init()).catch((error) => {
      logger.error(loggable(error))
    })
  }

  return { shared, likec4 }
}

/**
 * Most probably you don't need to use this function directly.
 * Use {@link createLanguageServices} instead.
 * @internal
 */
export function createSharedServices(context: Partial<LanguageServicesContext> = {}): LikeC4SharedServices {
  const moduleContext = {
    ...NoFileSystem,
    ...NoLikeC4ManualLayouts,
    ...MemoryUnstorage,
    ...context,
  }
  return inject(
    createDefaultSharedModule({
      ...moduleContext,
      // The LikeC4 module below supplies the provider with the extended services.
      fileSystemProvider: () => new NoopFileSystemProvider(),
    }),
    LikeC4GeneratedSharedModule,
    createLikeC4SharedModule(moduleContext),
  )
}

// Copied from langium/src/dependency-injection.ts as it is not exported.
// Hardened for CodeQL js/prototype-pollution-utility: block dangerous keys and only
// recurse when the key is an own property of target (see CodeQL CWE-915 guidance).
function _merge(target: Module<any>, source?: Module<any>): Module<unknown> {
  if (source) {
    for (const [key, value2] of Object.entries(source)) {
      if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue
      }
      if (value2 === undefined) {
        continue
      }
      const ownOnTarget = Object.hasOwn(target, key)
      const value1 = target[key]
      if (
        ownOnTarget &&
        value1 !== null &&
        value2 !== null &&
        typeof value1 === 'object' &&
        typeof value2 === 'object'
      ) {
        target[key] = _merge(value1, value2)
      } else {
        target[key] = value2
      }
    }
  }
  return target
}
