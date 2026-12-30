import { type RestrictedImport, noFolders, onlyComponents, packageConfig, zone } from '../../devops/oxlint.ts'

// The layers are described in `.agents/instructions/diagram.md`

const everywhere: RestrictedImport[] = [
  {
    regex: '^likec4:',
    message: 'The diagram does not know where the data comes from. Wire it in `packages/likec4-spa`.',
  },
  {
    regex: '^@likec4/(language-server|language-services|vite-plugin|spa)(/|$)',
    message: 'The diagram depends only on the core, the styles and `@likec4/layouts/sequence`.',
  },
  {
    group: ['@likec4/layouts', '@likec4/layouts/**', '!@likec4/layouts/sequence'],
    message: 'Only \'@likec4/layouts/sequence\' is allowed, the rest brings Graphviz into the browser.',
  },
]

const features = ['overlays', 'navigationpanel', 'search', 'projects-overview']

/** `typedSystem` finds the actors of the diagram, every actor needs it */
const engine: RestrictedImport = {
  group: ['**/likec4diagram', '**/likec4diagram/**', '!**/likec4diagram/state/utils'],
  allowTypeImports: true,
  message: 'Lower layers do not import the diagram engine, except types and `typedSystem`.',
}

export default packageConfig({
  rules: {
    'typescript/no-floating-promises': 'off',
  },
  overrides: [
    zone(['src/**'], everywhere),
    zone(
      ['src/base/**'],
      [
        ...everywhere,
        noFolders(
          ['base-primitives', 'components', 'custom', 'editor', 'likec4diagram', ...features],
          '`base` is the lowest layer.',
        ),
      ],
    ),
    zone(
      ['src/base-primitives/**'],
      [
        ...everywhere,
        noFolders(
          ['components', 'custom', 'editor', 'likec4diagram', ...features],
          '`base-primitives` is built only on `base` and the utilities.',
        ),
      ],
    ),
    zone(
      ['src/{components,context,customization,hooks,shadowroot,utils}/**'],
      [
        ...everywhere,
        engine,
        noFolders(
          ['custom', 'editor', ...features],
          'Utilities do not import the features that use them, except types.',
          {
            allowTypeImports: true,
          },
        ),
      ],
      {
        // Already derives the features from the state of the diagram machine
        excludeFiles: ['src/hooks/useDiagramCompareLayout.ts'],
      },
    ),
    zone([`src/{${features.join(',')}}/**`], [...everywhere, engine], {
      excludeFiles: [
        // They take small helpers from the engine. Do not add other files here
        'src/navigationpanel/NavigationPanelControls.tsx',
        'src/overlays/relationships-browser/actor.ts',
        'src/overlays/relationships-browser/subject-transition.ts',
      ],
    }),
    zone(
      ['src/editor/**'],
      [...everywhere, {
        ...engine,
        group: [
          '**/likec4diagram',
          '**/likec4diagram/**',
          '!**/likec4diagram/state/utils',
          '!**/likec4diagram/state/createViewChange',
        ],
        message: 'The editor takes from the diagram engine only types, `typedSystem` and `createViewChange`.',
      }, noFolders(['custom', ...features], 'The editor does not depend on other features.')],
      { excludeFiles: ['**/*.spec.ts'] },
    ),
    onlyComponents(['src/**/*.tsx'], {
      wrappers: ['customizable', 'memoEdge', 'withProps'],
      excludeFiles: [
        // A context, its provider and its hooks stay in one file
        'src/context/**',
        'src/editor/LikeC4EditorProvider.tsx',
        'src/hooks/safeContext.tsx',
        'src/likec4diagram/ui/sequence-outline/OutlineHost.tsx',
        'src/likec4diagram/ui/sequence-outline/StoreProvider.tsx',
        // Components as an object: Fast Refresh does not see them. Do not add other files here
        'src/base-primitives/edge/EdgeMarkers.tsx',
        'src/components/NavigationPanel.tsx',
      ],
    }),
  ],
})
