import useDocumentSelector from '#useDocumentSelector'
import { watchDebounced } from '@reactive-vscode/vueuse'
import {
  defineService,
  extensionContext,
  onDeactivate,
  toValue,
  useDisposable,
} from 'reactive-vscode'
import { first } from 'remeda'
import * as vscode from 'vscode'
import {
  type LanguageClientOptions,
  type NodeModule,
  CancellationStrategy,
  LanguageClient as NodeLanguageClient,
  State,
  TransportKind,
} from 'vscode-languageclient/node'
import { config } from '../config'
import { useExtensionLogger } from '../useExtensionLogger.ts'
import { isLikeC4Source } from '../utils.ts'
import { cacheDirEnv } from './cacheDirEnv.ts'
import { describeChecked, MINIMUM_NODE_MAJOR, PREFERRED_NODE_MAJOR } from './resolveNodeRuntime.ts'
import { useCacheDir } from './useCacheDir.ts'
import { useNodeRuntime } from './useNodeRuntime.ts'

const useLanguageClient = defineService(() => {
  const { output } = useExtensionLogger()
  const { resolveNodeRuntime } = useNodeRuntime()
  const cacheDir = useCacheDir()

  const serverModule = vscode.Uri.joinPath(
    extensionContext.value!.extensionUri,
    'dist',
    'node',
    'language-server.mjs',
  )

  // If the extension is launched in debug mode then the debug server options are used
  // Otherwise the run options are used
  // Runtime is resolved on start
  const serverOptions: { run: NodeModule; debug: NodeModule } = {
    run: {
      module: serverModule.fsPath,
      transport: TransportKind.ipc,
      options: {
        execArgv: ['--enable-source-maps'],
      },
    },
    debug: {
      module: serverModule.fsPath,
      transport: TransportKind.ipc,
      options: {
        env: {
          NODE_ENV: 'development',
        },
        execArgv: [
          '--enable-source-maps',
          '--nolazy',
          `--inspect${process.env['DEBUG_BREAK'] ? '-brk' : ''}=${process.env['DEBUG_SOCKET'] || '9229'}`,
        ],
      },
    },
  }

  const documentSelector = useDocumentSelector()

  const workspaceFolder = first(vscode.workspace.workspaceFolders ?? [])

  const clientOptions: LanguageClientOptions = {
    documentSelector: toValue(documentSelector) as any,
    outputChannel: useDisposable(vscode.window.createOutputChannel('LikeC4 Language Server', { log: true })),
    connectionOptions: {
      cancellationStrategy: CancellationStrategy.Message,
    },
    markdown: {
      isTrusted: true,
      supportHtml: true,
    },
    ...(workspaceFolder ? { workspaceFolder } : {}),
    diagnosticPullOptions: {
      onTabs: true,
      match(_, resource) {
        return isLikeC4Source(resource.path)
      },
    },
  }

  let isNodeSuggested = false

  function suggestChangeNode(reason: string): void {
    if (isNodeSuggested) {
      return
    }
    isNodeSuggested = true
    const message =
      `LikeC4 language server failed to start. ${reason} Install Node.js ${PREFERRED_NODE_MAJOR} or newer, or set the path to it in the extension settings.`
    output.error(message)
    output.show(true)
    vscode.window
      .showErrorMessage(
        message,
        'Download Node.js',
        'Configure Node',
      )
      .then(selection => {
        switch (selection) {
          case 'Download Node.js':
            return vscode.env.openExternal(vscode.Uri.parse('https://nodejs.org/en/download'))
          case 'Configure Node':
            return vscode.commands.executeCommand('workbench.action.openSettings', 'likec4.node.path')
          default:
            return undefined
        }
      })
  }

  class LikeC4LanguageClient extends NodeLanguageClient {
    override async start(): Promise<void> {
      const { runtime, checked } = await resolveNodeRuntime()
      if (!runtime) {
        const reason = `Node.js ${MINIMUM_NODE_MAJOR} or newer is required (${describeChecked(checked)}).`
        suggestChangeNode(reason)
        throw new Error(reason)
      }
      for (const options of [serverOptions.run, serverOptions.debug]) {
        options.runtime = runtime.command
        options.options = {
          ...options.options,
          env: { ...options.options?.env, ...runtime.env, ...cacheDirEnv(cacheDir) },
        }
      }
      await super.start()
    }
  }

  const client: NodeLanguageClient = new LikeC4LanguageClient(
    'likec4',
    'LikeC4 Language Server',
    serverOptions,
    clientOptions,
  )

  let hasReachedRunning = false

  const onDidChangeState = useDisposable(
    client.onDidChangeState(({ newState }) => {
      if (newState === State.Running) {
        hasReachedRunning = true
        // If the server is running for 5 seconds,
        // we can assume it started successfully and unsubscribe
        setTimeout(() => {
          if (client.isRunning()) {
            onDidChangeState.dispose()
          }
        }, 5000).unref()
      }
      // If the server never reached Running, suggest checking Node.js version
      if (newState === State.Stopped && !hasReachedRunning) {
        suggestChangeNode('This may be caused by an incompatible Node.js version.')
        onDidChangeState.dispose()
      }
    }),
  )

  let restartPromptPromise: PromiseLike<any> | undefined

  watchDebounced(() => config.node.path, () => {
    restartPromptPromise ??= vscode.window.showInformationMessage(
      'Run command "Restart Extension Host" to use the updated Node.js path',
      'Restart Now',
    ).then((selection) => {
      restartPromptPromise = undefined
      if (!selection) {
        return
      }
      vscode.commands.executeCommand('workbench.action.restartExtensionHost')
    })
  }, {
    debounce: 2_000,
  })

  onDeactivate(async () => {
    if (client.isRunning()) {
      await client.stop(1000)
    }
  })

  return useDisposable(client)
})

export default useLanguageClient
