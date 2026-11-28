// Routes LSP requests for Markdown views (`*.c4.md`, experiment) to the Markdown providers.
//
// Markdown views are not Langium documents: the request handlers registered by Langium
// return `null` for them (the service registry has no services for `.md`).
// The connection is patched before Langium registers its handlers, so every handler
// for completion, definition and hover is wrapped: `*.c4.md` goes to the Markdown providers,
// everything else goes to the Langium handler unchanged.

import type { Connection } from 'vscode-languageserver'
import type {
  CompletionList,
  CompletionParams,
  DefinitionParams,
  Hover,
  HoverParams,
  InitializeResult,
  LocationLink,
} from 'vscode-languageserver-protocol'
import type { LikeC4Services } from '../../module'
import { loggable } from '@likec4/log'
import { CancellationToken, CompletionTriggerKind } from 'vscode-languageserver-protocol'
import { logger as rootLogger } from '../../logger'
import { isMarkdownViewFile } from '../../markdown-views'
import { MarkdownViewCompletionProvider } from './MarkdownViewCompletionProvider'
import { MarkdownViewDefinitionProvider } from './MarkdownViewDefinitionProvider'
import { MarkdownViewHoverProvider } from './MarkdownViewHoverProvider'

const logger = rootLogger.getChild('markdown-views')

/**
 * Completion trigger characters needed only by Markdown views (YAML values after `key: `, `[a, `, `- `).
 * Requests from DSL documents triggered by them are answered with `null`, Langium never sees them.
 * (`[` and `:` are already trigger characters of the DSL, for refs in Markdown strings)
 */
export const MarkdownViewTriggerCharacters = [' '] as const

/**
 * Markdown view providers, as used by the dispatcher
 */
export interface MarkdownViewsLspHandlers {
  completion(params: CompletionParams, token: CancellationToken): Promise<CompletionList | null>
  definition(params: DefinitionParams, token: CancellationToken): Promise<LocationLink[] | null>
  hover(params: HoverParams, token: CancellationToken): Promise<Hover | null>
}

/**
 * Creates the handlers on top of the Markdown view providers
 */
export function createMarkdownViewsLspHandlers(services: LikeC4Services): MarkdownViewsLspHandlers {
  const completion = new MarkdownViewCompletionProvider(services)
  const definition = new MarkdownViewDefinitionProvider(services)
  const hover = new MarkdownViewHoverProvider(services)
  return {
    completion: (params, token) => completion.getCompletion(params, token),
    definition: async (params, token) => definition.getDefinition(params, token),
    hover: (params, token) => hover.getHover(params, token),
  }
}

/**
 * Subset of the connection patched by {@link routeMarkdownViewRequests}
 */
export type RoutedConnection = Pick<Connection, 'onCompletion' | 'onDefinition' | 'onHover' | 'onInitialize'>

function isMarkdownOnlyTrigger(params: CompletionParams): boolean {
  return params.context?.triggerKind === CompletionTriggerKind.TriggerCharacter
    && (MarkdownViewTriggerCharacters as readonly string[]).includes(params.context.triggerCharacter ?? '')
}

async function safely<T>(method: string, uri: string, fn: () => Promise<T | null>): Promise<T | null> {
  try {
    return await fn()
  } catch (error) {
    logger.warn(`${method} failed for ${uri}`, { error: loggable(error) })
    return null
  }
}

/**
 * Adds the trigger characters of Markdown views to the completion options
 */
function withMarkdownTriggers(result: InitializeResult): InitializeResult {
  const completionProvider = result.capabilities.completionProvider
  if (!completionProvider) {
    return result
  }
  const triggerCharacters = [...(completionProvider.triggerCharacters ?? [])]
  for (const char of MarkdownViewTriggerCharacters) {
    if (!triggerCharacters.includes(char)) {
      triggerCharacters.push(char)
    }
  }
  return {
    ...result,
    capabilities: {
      ...result.capabilities,
      completionProvider: { ...completionProvider, triggerCharacters },
    },
  }
}

function isInitializeResult(value: unknown): value is InitializeResult {
  return !!value && typeof value === 'object' && 'capabilities' in value
}

/**
 * Patches the connection, so that handlers registered afterwards (by Langium) only see non-Markdown documents:
 * completion, definition and hover requests for `*.c4.md` go to `handlers`.
 * Also adds {@link MarkdownViewTriggerCharacters} to the completion trigger characters of the initialize result.
 *
 * Must be called before `startLanguageServer` from `langium/lsp`.
 */
export function routeMarkdownViewRequests(
  connection: RoutedConnection,
  handlers: MarkdownViewsLspHandlers | (() => MarkdownViewsLspHandlers),
): void {
  let resolved: MarkdownViewsLspHandlers | null = typeof handlers === 'function' ? null : handlers
  const md = () => (resolved ??= (handlers as () => MarkdownViewsLspHandlers)())

  const onCompletion = connection.onCompletion.bind(connection)
  connection.onCompletion = handler =>
    onCompletion((params, token, workDone, resultProgress) => {
      const uri = params.textDocument.uri
      if (isMarkdownViewFile(uri)) {
        return safely('completion', uri, () => md().completion(params, token ?? CancellationToken.None))
      }
      if (isMarkdownOnlyTrigger(params)) {
        return null
      }
      return handler(params, token, workDone, resultProgress)
    })

  const onDefinition = connection.onDefinition.bind(connection)
  connection.onDefinition = handler =>
    onDefinition((params, token, workDone, resultProgress) => {
      const uri = params.textDocument.uri
      if (isMarkdownViewFile(uri)) {
        return safely('definition', uri, () => md().definition(params, token ?? CancellationToken.None))
      }
      return handler(params, token, workDone, resultProgress)
    })

  const onHover = connection.onHover.bind(connection)
  connection.onHover = handler =>
    onHover((params, token, workDone, resultProgress) => {
      const uri = params.textDocument.uri
      if (isMarkdownViewFile(uri)) {
        return safely('hover', uri, () => md().hover(params, token ?? CancellationToken.None))
      }
      return handler(params, token, workDone, resultProgress)
    })

  const onInitialize = connection.onInitialize.bind(connection)
  connection.onInitialize = handler =>
    onInitialize(async (params, token, workDone) => {
      const result = await handler(params, token, workDone)
      return isInitializeResult(result) ? withMarkdownTriggers(result) : result
    })
}
