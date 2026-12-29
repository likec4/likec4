import { type RestrictedImport, noFolders, onlyComponents, packageConfig, zone } from '../../devops/oxlint.ts'

// The layers are described in `.agents/instructions/spa.md`

const everywhere: RestrictedImport[] = [
  {
    // `likec4/react` bundles xyflow. A value imported here comes from a second copy,
    // which does not see the React context of the diagram (only in the built app, dev works)
    regex: '^@xyflow/(react|system)$',
    allowTypeImports: true,
    message: 'Import values from \'@likec4/diagram/custom\', only types are allowed from here.',
  },
  {
    group: ['@likec4/diagram/**', '!@likec4/diagram/custom'],
    message:
      'Import from \'@likec4/diagram\' or \'@likec4/diagram/custom\', deep imports do not work in the built app.',
  },
  {
    regex: '^@likec4/(language-server|language-services)(/|$)',
    message: 'The browser app talks to the language server only through \'likec4:rpc\'.',
  },
  {
    group: [
      '@likec4/vite-plugin',
      '@likec4/vite-plugin/**',
      '!@likec4/vite-plugin/internal',
      '!@likec4/vite-plugin/ai/tools',
    ],
    message: 'Only \'@likec4/vite-plugin/internal\' and \'@likec4/vite-plugin/ai/tools\' work in the browser.',
  },
]

const aichat: RestrictedImport = {
  regex: '^(\\.\\./)+aichat/.+',
  message: 'Import LazyAIChat from the index of \'aichat\', it loads the chat only when AI is available.',
}

const routes = noFolders(['routes'], 'Routes are the top layer, nothing imports them.')
const pages = noFolders(['pages'], 'Only routes import pages. Move what is shared to \'components\'.')
const next = noFolders(['next'], 'Only routes import the docking shell. Move what is shared to \'components\'.')

const features = ['views', 'changes', 'inspector', 'search', 'workspace']

const shell = [...everywhere, aichat, routes, pages]

export default packageConfig({
  rules: {
    'typescript/no-floating-promises': 'off',
  },
  overrides: [
    // `shims/` is not listed: it stands for `likec4/react` in dev
    zone(['src/**', 'codegen/**'], [...everywhere, aichat]),
    zone(['src/{components,context,aichat,relationship-browser}/**'], [...everywhere, routes, pages, next]),
    zone(['src/pages/**'], [...everywhere, aichat, routes, next]),
    zone(
      ['src/pages/**'],
      [...everywhere, aichat, routes, next, {
        regex: '^\\./[A-Z]',
        message: 'Do not import sibling pages. Move what is shared to \'components\'.',
      }],
      {
        // `ViewEditor` takes shared parts from `ViewReact`
        excludeFiles: ['src/pages/*.spec.*', 'src/pages/ViewEditor.tsx'],
      },
    ),
    zone(['src/next/**'], shell),
    zone(
      ['src/next/state/**'],
      [
        ...shell,
        noFolders(
          [...features, 'ui', 'elements', 'controls', 'layout', 'top-bar', 'tabs'],
          'The state does not depend on components.',
          {
            allowTypeImports: true,
          },
        ),
      ],
    ),
    zone(
      ['src/next/{ui,elements,controls}/**'],
      [
        ...shell,
        noFolders(
          [...features, 'layout', 'top-bar', 'tabs'],
          'Shared components do not depend on the features that use them.',
        ),
      ],
    ),
    onlyComponents(['src/next/**/*.tsx'], { wrappers: ['createLink'] }),
  ],
})
