import type { Argv } from 'yargs'
import { configureLanguageServerLogger } from '@likec4/language-server'
import { type HttpAuthOptions, httpAuthFromArgs, startLikeC4MCP } from '@likec4/mcp'
import k from 'tinyrainbow'
import { boxen } from '../../logger'
import { cacheDir, logLevel, path, useDotBin, verbose, verboseLogLevel } from '../options'

const mcpCmd = <T>(yargs: Argv<T>) => {
  return yargs
    .command({
      command: 'mcp [path]',
      aliases: [],
      describe: 'Start MCP server',
      builder: y =>
        y
          .usage(`${k.bold('Usage:')} $0 mcp [path]`)
          .positional('path', path)
          .option('stdio', {
            boolean: true,
            description: 'use stdio transport',
            conflicts: ['http', 'port'],
          })
          .option('http', {
            boolean: true,
            description: 'use streamable http transport (use 33335 port by default)',
            conflicts: 'stdio',
          })
          .option('port', {
            alias: 'p',
            number: true,
            description: 'enables http transport and sets the port',
            conflicts: 'stdio',
          })
          .option('allowed-origins', {
            string: true,
            description: 'comma-separated origins allowed to call the http server from a browser (default: any)',
            conflicts: 'stdio',
          })
          .option('auth-issuer', {
            string: true,
            description: 'require an OAuth access token of this authorization server on the http server',
            conflicts: 'stdio',
            implies: 'auth-resource',
          })
          .option('auth-resource', {
            string: true,
            description: 'public URL of the MCP endpoint, advertised to clients (required with --auth-issuer)',
            implies: 'auth-issuer',
          })
          .option('auth-audience', {
            string: true,
            description: 'expected audience of the access tokens (default: the resource)',
            implies: 'auth-issuer',
          })
          .option('auth-client-ids', {
            string: true,
            description: 'comma-separated OAuth clients whose tokens are accepted (default: any)',
            implies: 'auth-issuer',
          })
          .option('auth-scopes', {
            string: true,
            description: 'comma-separated scopes advertised to clients',
            implies: 'auth-issuer',
          })
          .option('read-only', {
            boolean: true,
            description: 'do not register the tools that write to the workspace (apply-semantic-layout)',
          })
          .option('use-dot', useDotBin)
          .option('cache-dir', cacheDir)
          .option('log-level', logLevel)
          .option('verbose', verbose)
          .showHidden()
          .epilog(`${k.bold('Examples:')}
${k.green('$0 mcp')}
  ${k.gray('Start MCP with default stdio transport')}
${k.green('$0 mcp --http ./src')}
  ${k.gray('Start MCP with streamable http transport on port 33335 at ./src folder')}
${k.green('$0 mcp -p 1234')}
  ${k.gray('Start MCP with streamable http transport on port 1234')}
`),
      handler: async args => {
        if (args.http || args.port) {
          configureLanguageServerLogger({
            colors: k.isColorSupported,
            logLevel: args.verbose ? verboseLogLevel : args.logLevel,
          })
          const allowedOrigins = args.allowedOrigins?.split(',').map(o => o.trim()).filter(Boolean)
          const auth = httpAuthFromArgs({
            issuer: args.authIssuer,
            resource: args.authResource,
            audience: args.authAudience,
            clientIds: args.authClientIds,
            scopes: args.authScopes,
          })
          await startHttpMcp(args.path, args.useDot, args.port, allowedOrigins, args.readOnly, auth, args.cacheDir)
        } else {
          configureLanguageServerLogger({
            useStdErr: true,
            colors: false,
            logLevel: args.verbose ? verboseLogLevel : args.logLevel,
          })
          await startStdioMcp(args.path, args.useDot, args.readOnly, args.cacheDir)
        }
      },
    })
}

async function startHttpMcp(
  path: string,
  useDotBin: boolean,
  port = 33335,
  allowedOrigins?: string[],
  readOnly = false,
  auth?: HttpAuthOptions,
  cacheDir?: string,
) {
  await startLikeC4MCP({
    workspacePath: path,
    mcp: { port, allowedOrigins, auth },
    watch: true,
    configureLogger: false,
    graphviz: useDotBin ? 'binary' : 'wasm',
    cacheDir,
    readOnly,
  })
  boxen(
    [
      k.green('LikeC4 MCP served at:'),
      `
{
  "mcpServers": {
    "likec4": {
      "url": "http://localhost:${port}/mcp"
    }
  }
}      

${k.dim('Documentation:')}
${k.underline('https://likec4.dev/tooling/mcp/#using-extension')}
`,
    ].join('\n'),
  )
}

async function startStdioMcp(path: string, useDotBin: boolean, readOnly = false, cacheDir?: string) {
  await startLikeC4MCP({
    workspacePath: path,
    mcp: 'stdio',
    watch: true,
    configureLogger: false,
    graphviz: useDotBin ? 'binary' : 'wasm',
    cacheDir,
    readOnly,
  })
}

export default mcpCmd
