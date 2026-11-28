import type { Connection } from 'vscode-languageserver'
import type { MarkdownViewsLspHandlers, RoutedConnection } from './dispatcher'
import { addCompletionHandler, addGotoDefinitionHandler, addHoverHandler } from 'langium/lsp'
import { describe, it, vi } from 'vitest'
import { CancellationToken, CompletionTriggerKind } from 'vscode-languageserver-protocol'
import { createTestServices } from '../../test'
import { createMarkdownViewsLspHandlers, routeMarkdownViewRequests } from './dispatcher'

type AnyHandler = (...args: any[]) => any

/**
 * Minimal connection that keeps the registered handlers
 */
function fakeConnection() {
  const registered = {} as Record<'completion' | 'definition' | 'hover' | 'initialize', AnyHandler>
  const register = (name: keyof typeof registered) => (handler: AnyHandler) => {
    registered[name] = handler
    return { dispose: () => {} }
  }
  const connection = {
    onCompletion: register('completion'),
    onDefinition: register('definition'),
    onHover: register('hover'),
    onInitialize: register('initialize'),
  }
  return {
    registered,
    // The fake implements only the routed methods
    routed: connection as unknown as RoutedConnection,
    connection: connection as unknown as Connection,
  }
}

function spyHandlers() {
  return {
    completion: vi.fn<MarkdownViewsLspHandlers['completion']>(async () => ({
      isIncomplete: false,
      items: [{ label: 'md' }],
    })),
    definition: vi.fn<MarkdownViewsLspHandlers['definition']>(async () => []),
    hover: vi.fn<MarkdownViewsLspHandlers['hover']>(async () => ({ contents: 'md' })),
  } satisfies MarkdownViewsLspHandlers
}

const token = CancellationToken.None
const position = { line: 0, character: 0 }
const dslUri = 'file:///test/workspace/src/model.c4'
const mdUri = 'file:///test/workspace/src/flow.c4.md'

describe('routeMarkdownViewRequests', () => {
  it('routes *.c4.md to the markdown handlers, everything else to the original handlers', async ({ expect }) => {
    const { routed, registered } = fakeConnection()
    const md = spyHandlers()
    routeMarkdownViewRequests(routed, md)
    const langium = {
      completion: vi.fn<AnyHandler>(() => 'langium-completion'),
      definition: vi.fn<AnyHandler>(() => 'langium-definition'),
      hover: vi.fn<AnyHandler>(() => 'langium-hover'),
    }
    routed.onCompletion(langium.completion)
    routed.onDefinition(langium.definition)
    routed.onHover(langium.hover)

    const dsl = { textDocument: { uri: dslUri }, position }
    expect(await registered.completion(dsl, token)).toBe('langium-completion')
    expect(await registered.definition(dsl, token)).toBe('langium-definition')
    expect(await registered.hover(dsl, token)).toBe('langium-hover')
    expect(md.completion).not.toHaveBeenCalled()
    expect(md.definition).not.toHaveBeenCalled()
    expect(md.hover).not.toHaveBeenCalled()

    const mdParams = { textDocument: { uri: mdUri }, position }
    expect(await registered.completion(mdParams, token)).toEqual({ isIncomplete: false, items: [{ label: 'md' }] })
    expect(await registered.definition(mdParams, token)).toEqual([])
    expect(await registered.hover(mdParams, token)).toEqual({ contents: 'md' })
    expect(langium.completion).toHaveBeenCalledTimes(1)
    expect(langium.definition).toHaveBeenCalledTimes(1)
    expect(langium.hover).toHaveBeenCalledTimes(1)
  })

  it('answers markdown-only trigger characters in DSL documents with null', async ({ expect }) => {
    const { routed, registered } = fakeConnection()
    routeMarkdownViewRequests(routed, spyHandlers())
    const langium = vi.fn<AnyHandler>(() => 'langium')
    routed.onCompletion(langium)

    const params = (triggerCharacter: string) => ({
      textDocument: { uri: dslUri },
      position,
      context: { triggerKind: CompletionTriggerKind.TriggerCharacter, triggerCharacter },
    })
    expect(await registered.completion(params(' '), token)).toBeNull()
    expect(langium).not.toHaveBeenCalled()
    // DSL trigger characters are passed through
    expect(await registered.completion(params('.'), token)).toBe('langium')
    expect(await registered.completion(params('['), token)).toBe('langium')
  })

  it('returns null if a markdown handler fails', async ({ expect }) => {
    const { routed, registered } = fakeConnection()
    const md = spyHandlers()
    md.hover.mockRejectedValueOnce(new Error('boom'))
    routeMarkdownViewRequests(routed, md)
    routed.onHover(vi.fn<AnyHandler>())
    expect(await registered.hover({ textDocument: { uri: mdUri }, position }, token)).toBeNull()
  })

  it('adds markdown trigger characters to the initialize result', async ({ expect }) => {
    const { routed, registered } = fakeConnection()
    routeMarkdownViewRequests(routed, spyHandlers())
    routed.onInitialize(async () => ({
      capabilities: {
        hoverProvider: true,
        completionProvider: { triggerCharacters: ['.', '#', '[', ':'] },
      },
    }))
    const result = await registered.initialize({}, token, undefined)
    expect(result.capabilities.hoverProvider).toBe(true)
    expect(result.capabilities.completionProvider.triggerCharacters).toEqual(['.', '#', '[', ':', ' '])
  })

  it('DSL requests get the same results from Langium handlers', async ({ expect }) => {
    await using t = createTestServices()
    const { document } = await t.validate(`
      specification {
        element component
      }
      model {
        cloud = component 'Cloud'
        api = component {
          -> cloud
        }
      }
    `)
    const uri = document.uri.toString()

    const { routed, connection, registered } = fakeConnection()
    routeMarkdownViewRequests(routed, () => createMarkdownViewsLspHandlers(t.services))
    addCompletionHandler(connection, t.services.shared)
    addGotoDefinitionHandler(connection, t.services.shared)
    addHoverHandler(connection, t.services.shared)

    const text = document.textDocument.getText()
    // On `cloud` in `-> cloud`
    const target = document.textDocument.positionAt(text.lastIndexOf('cloud') + 2)
    const params = { textDocument: { uri }, position: target }

    const definition = await registered.definition(params, token)
    expect(definition).toEqual(
      await t.services.lsp.DefinitionProvider.getDefinition(document, params, token),
    )
    expect(definition).toHaveLength(1)

    const hover = await registered.hover(params, token)
    expect(hover).toEqual(await t.services.lsp.HoverProvider.getHoverContent(document, params, token))
    expect(hover).toHaveProperty('contents')

    const completion = await registered.completion(params, token)
    expect(completion).toEqual(await t.services.lsp.CompletionProvider.getCompletion(document, params, token))
    expect(completion.items.length).toBeGreaterThan(0)
  })
})
