import type { LikeC4ProjectJsonConfig } from '@likec4/config'
import type { ComputedLikeC4ModelData, ProjectId } from '@likec4/core'
import type { LikeC4Model } from '@likec4/core/model'
import type { LiteralUnion } from 'type-fest'
import * as assert from 'node:assert'
import { configureLogger, getNoopSink } from '@likec4/log'
import { type LangiumDocument, DocumentState, TextDocument, UriUtils } from 'langium'
import { entries, flatMap, join, once, pipe } from 'remeda'
import stripIndent from 'strip-indent'
import { DiagnosticSeverity } from 'vscode-languageserver-types'
import { URI, Utils } from 'vscode-uri'
import { type LikeC4LangiumDocument, isLikeC4UserDocument } from '../ast'
import { type LanguageServicesContext, createLanguageServices } from '../module'

const messageText = (message: string | { value: string }): string =>
  typeof message === 'string' ? message : message.value

export function createTestServices(options?: {
  workspace?: string
  projectConfig?: Partial<LikeC4ProjectJsonConfig>
  context?: Partial<LanguageServicesContext>
}) {
  configureLogger({
    sinks: {
      console: getNoopSink(),
    },
  })
  const workspace = options?.workspace ?? 'file:///test/workspace'
  const projectConfig = options?.projectConfig

  const services = createLanguageServices(options?.context ?? {}).likec4
  const metaData = services.LanguageMetaData
  const langiumDocuments = services.shared.workspace.LangiumDocuments
  const documentBuilder = services.shared.workspace.DocumentBuilder
  const modelBuilder = services.likec4.ModelBuilder
  const workspaceUri = URI.parse(workspace)
  const formatter = services.lsp.Formatter
  const workspaceFolder = {
    name: projectConfig?.name || 'test-project',
    uri: workspaceUri.toString(),
  }
  let documentIndex = 1

  const resolveUri = (uri: string) => {
    return Utils.resolvePath(
      workspaceUri,
      './src/',
      uri,
    )
  }

  const initialize = once(async () => {
    services.shared.workspace.ConfigurationProvider.updateConfiguration({
      settings: { likec4: { formatting: { quoteStyle: 'single' } } },
    })
    services.shared.workspace.WorkspaceManager.initialize({
      capabilities: {},
      processId: null,
      rootUri: workspaceFolder.uri,
      workspaceFolders: [workspaceFolder],
    })
    await services.shared.workspace.WorkspaceManager.initialized([workspaceFolder])

    // Register project with config if provided...
    if (projectConfig) {
      const projectFolderUri = Utils.resolvePath(workspaceUri, 'src')
      await services.shared.workspace.ProjectsManager.registerProject({
        config: {
          name: projectConfig?.name || 'test-project',
          title: projectConfig?.title || 'Test Project',
          contactPerson: projectConfig?.contactPerson || 'Unknown',
          imageAliases: projectConfig?.imageAliases || {},
          exclude: projectConfig?.exclude || ['node_modules'],
          inferTechnologyFromIcon: projectConfig?.inferTechnologyFromIcon,
          implicitViews: projectConfig?.implicitViews ?? false,
        },
        folderUri: projectFolderUri,
      })
    }
  })

  const addDocument = async (input: string, uri?: string) => {
    await initialize()
    const docUri = resolveUri(
      uri ?? `${documentIndex++}${metaData.fileExtensions[0]}`,
    )
    const document = services.shared.workspace.LangiumDocumentFactory.fromString(
      stripIndent(input),
      docUri,
    )
    langiumDocuments.addDocument(document)
    return document as LikeC4LangiumDocument
  }

  const removeDocument = async (doc: LangiumDocument | URI | string) => {
    const uri = typeof doc === 'string' ? resolveUri(doc) : (doc instanceof URI ? doc : doc.uri)
    await documentBuilder.update([], [uri])
  }

  /**
   * Emulates user edit: same document, new text version
   */
  const edit = async (doc: LangiumDocument, input: string) => {
    const textDocuments = services.shared.workspace.TextDocuments
    assert.ok(textDocuments, 'TextDocuments service is not available')
    textDocuments.set(TextDocument.create(
      doc.uri.toString(),
      doc.textDocument.languageId,
      doc.textDocument.version + 1,
      stripIndent(input),
    ))
    await documentBuilder.update([doc.uri], [])
  }

  const parse = async (input: string, uri?: string) => {
    const document = await addDocument(input, uri)
    await documentBuilder.build([document], { validation: false })
    return document as LikeC4LangiumDocument
  }

  const validate = async (input: string | LikeC4LangiumDocument, uri?: string) => {
    const document = typeof input === 'string' ? await addDocument(input, uri) : input
    await documentBuilder.build([document], { validation: true })
    const diagnostics = document.diagnostics ?? []
    const warnings = diagnostics.flatMap(d => d.severity === DiagnosticSeverity.Warning ? messageText(d.message) : [])
    const errors = diagnostics.flatMap(d => d.severity === DiagnosticSeverity.Error ? messageText(d.message) : [])
    return {
      document,
      diagnostics,
      warnings,
      errors,
      get error(): string {
        return errors.join('\n')
      },
      get formattedError(): string {
        return pipe(
          diagnostics,
          flatMap(validationError => {
            const line = validationError.range.start.line
            const messages = messageText(validationError.message).split('\n')
            if (messages.length > 5) {
              messages.length = 5
              messages.push('...')
            }
            return messages
              .map((message, i) => {
                if (i === 0) {
                  return `Line ${line}: ${message}`
                }
                return ' '.repeat(10) + message
              })
          }),
          join('\n'),
        )
      },
    }
  }

  const format = async (input: string | LikeC4LangiumDocument, uri?: string) => {
    const document = typeof input === 'string' ? await parse(stripIndent(input), uri) : input
    await documentBuilder.build([document], { validation: true })

    const edits = await formatter?.formatDocument(
      document,
      {
        options: { tabSize: 2, insertSpaces: true },
        textDocument: { uri: document.uri.toString() },
      },
    )

    return TextDocument.applyEdits(document.textDocument, edits ?? [])
  }

  const validateAll = async () => {
    const docs = [...langiumDocuments.all]
    assert.ok(docs.length > 0, 'no documents to validate')
    await documentBuilder.build(docs, { validation: true })
    const diagnostics = docs.flatMap(doc => doc.diagnostics ?? [])
    const warnings = diagnostics.flatMap(d => d.severity === DiagnosticSeverity.Warning ? messageText(d.message) : [])
    const errors = diagnostics.flatMap(d => d.severity === DiagnosticSeverity.Error ? messageText(d.message) : [])
    return {
      diagnostics,
      errors,
      warnings,
    }
  }

  const buildModel = async (): Promise<ComputedLikeC4ModelData> => {
    if (langiumDocuments.all.some(doc => doc.state < DocumentState.Validated)) {
      await validateAll()
    }
    const likec4model = await modelBuilder.computeModel()
    if (!likec4model) throw new Error('No model found')
    return likec4model.$data
  }

  const buildLikeC4Model = async (): Promise<LikeC4Model.Computed> => {
    if (langiumDocuments.all.some(doc => doc.state < DocumentState.Validated)) {
      await validateAll()
    }
    const likec4model = await modelBuilder.computeModel()
    if (!likec4model) throw new Error('No model found')
    return likec4model
  }

  /**
   * This will clear all documents
   */
  const resetState = async () => {
    documentIndex = 1
    const docs = langiumDocuments.sorted.filter(doc => isLikeC4UserDocument(doc)).map(doc => doc.uri)
    await documentBuilder.update([], docs)
    services.shared.workspace.WorkspaceManager.forceCleanCaches()
  }

  return {
    initialize,
    services,
    addDocument,
    removeDocument,
    edit,
    parse,
    validate,
    validateAll,
    buildModel,
    buildLikeC4Model,
    resetState,
    format,
    get likec4() {
      return services.likec4
    },
    [Symbol.dispose]: () => {
      services.likec4.LanguageServices.dispose().catch(err => {
        console.error(err)
      })
    },
    [Symbol.asyncDispose]: async () => {
      await services.likec4.LanguageServices.dispose()
    },
  }
}

/**
 * @example
 * ```ts
 * const { projects } = await createMultiProjectTestServices({
 *   project1: {
 *     doc1: `...`,
 *     doc2: `...`,
 *   },
 *   project2: {
 *     doc1: `...`,
 *   },
 * })
 * ```
 */
export async function createMultiProjectTestServices<const Projects extends Record<string, Record<string, string>>>(
  data: Projects,
  context?: Partial<LanguageServicesContext>,
) {
  const workspace = 'file:///test/workspace'
  const {
    initialize,
    services,
    addDocument,
    validateAll,
    resetState,
  } = createTestServices({ workspace, ...(context && { context }) })

  await initialize()

  const projects = {} as {
    readonly [K in keyof Projects]: {
      readonly [L in keyof Projects[K]]: LikeC4LangiumDocument
    }
  }

  // Projects first, as at the start of a workspace: registering a project builds the documents that are there
  for (const name of Object.keys(data)) {
    const folderUri = UriUtils.joinPath(URI.parse(workspace), 'src', name)
    await services.shared.workspace.ProjectsManager.registerProject({
      config: {
        name,
        exclude: ['node_modules'],
      },
      folderUri,
    })
  }

  for (const [name, files] of entries(data)) {
    // @ts-ignore
    projects[name] = {} as any

    for (let [docName, content] of entries(files)) {
      const fileName = docName.endsWith('.c4') ? docName : `${docName}.c4`
      // @ts-ignore
      projects[name][docName] = await addDocument(content, `${name}/${fileName}`)
    }
  }

  async function buildLikeC4Model(projectId: LiteralUnion<keyof Projects, string>) {
    if (services.shared.workspace.LangiumDocuments.all.some(doc => doc.state < DocumentState.Validated)) {
      await validateAll()
    }
    const likec4model = await services.likec4.ModelBuilder.computeModel(projectId as ProjectId)
    if (!likec4model) throw new Error('No model found')
    return likec4model
  }

  async function buildModel(projectId: LiteralUnion<keyof Projects, string>) {
    const model = await buildLikeC4Model(projectId)
    return model.$data as ComputedLikeC4ModelData
  }

  return {
    services,
    projects,
    projectsManager: services.shared.workspace.ProjectsManager,
    addDocument: async (uri: string | URI, input: string) => {
      return await addDocument(input, uri.toString())
    },
    /**
     * Add document outside of projects
     */
    addDocumentOutside: async (input: string) => {
      return await addDocument(input)
    },
    validateAll,
    buildModel,
    buildLikeC4Model,
    resetState,

    [Symbol.asyncDispose]: async () => {
      await services.likec4.LanguageServices.dispose()
    },
  }
}

export type TestServices = ReturnType<typeof createTestServices>
export type TestParseFn = TestServices['validate']
export type TestValidateFn = TestServices['validate']
