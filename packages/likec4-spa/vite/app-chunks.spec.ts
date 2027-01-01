import { describe, it } from 'vitest'
import { appChunkGroups } from './app-chunks'

const groupOf = (id: string) =>
  appChunkGroups
    .filter(group => group.test.test(id))
    .map(group => group.name)

const pnpm = '/project/node_modules/.pnpm'
const likec4 = `${pnpm}/likec4@1.62.0_react@19.3.1/node_modules/likec4`

describe('appChunkGroups', () => {
  it.for<[id: string, group: string]>([
    [`${pnpm}/react-dom@19.3.1_react@19.3.1/node_modules/react-dom/client.js`, 'react'],
    ['/project/node_modules/framer-motion/dist/es/index.mjs', 'motion'],
    ['/project/node_modules/@floating-ui/react/dist/index.mjs', 'mantine'],
    [`${pnpm}/@xstate+react@6.0.0/node_modules/@xstate/react/dist/index.js`, 'libs'],
    [`${likec4}/__app__/src/chunks/@tanstack.mjs`, 'libs'],
    [`${likec4}/dist/core/chunks/libs/remark.mjs`, 'likec4-core'],
    [`${likec4}/styles/css/index.mjs`, 'likec4-core'],
    [`${likec4}/react/index.mjs`, 'likec4-diagram'],
    ['C:\\project\\node_modules\\likec4\\react\\index.mjs', 'likec4-diagram'],
  ])('puts %s into %s', ([id, name], { expect }) => {
    expect(groupOf(id)).toEqual([name])
  })

  it.for([
    // Loaded on demand
    `${likec4}/__app__/src/chunks/DockShell.mjs`,
    '/project/node_modules/@likec4/icons/aws/lambda.js',
    // Dependencies and files of the user
    '/project/node_modules/react-icons/index.mjs',
    '/project/likec4.customization.tsx',
  ])('leaves %s to the bundler', (id, { expect }) => {
    expect(groupOf(id)).toEqual([])
  })
})
