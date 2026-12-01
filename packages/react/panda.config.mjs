import { defineConfig } from '@likec4/styles/dev'

export default defineConfig({
  include: [
    'src/*.ts',
    '../diagram/src/**/*.{ts,tsx}',
    '../likec4-spa/src/**/*.{ts,tsx}',
  ],
  outdir: 'styled-system',
})
