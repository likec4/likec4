import { defineConfig } from '@likec4/styles/dev'

export default defineConfig({
  include: [
    '../../packages/diagram/src/**/*.{ts,tsx}',
    'src/**/*.{ts,tsx}',
  ],
  outdir: 'styled-system',
})
