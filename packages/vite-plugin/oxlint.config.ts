import { packageConfig, zone } from '../../devops/oxlint.ts'

// The boundaries are described in `.agents/instructions/vite-plugin.md`

export default packageConfig({
  overrides: [
    zone(
      ['src/**'],
      [{
        regex: '^@likec4/diagram(/|$)',
        message: 'This package runs in Node.js. Generated code imports the diagram from \'likec4/react\'.',
      }, {
        regex: '^@likec4/language-server(/|$)',
        allowTypeImports: true,
        message:
          'Only types. The language services come from \'@likec4/language-services/node\' or from the plugin options.',
      }],
    ),
  ],
})
