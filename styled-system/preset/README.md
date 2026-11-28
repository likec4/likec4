# `@likec4/style-preset`

Shared preset for [PandaCSS](https://panda-css.com/)

## Usage

The preset requires Panda CSS 2. If you use Panda CSS 1, upgrade to Panda CSS 2 before you add it.

```bash
pnpm add -D @likec4/style-preset @likec4/styles @pandacss/dev @pandacss/preset-base
```

Configure your `panda.config.ts`:

```ts
import { defineConfig } from '@pandacss/dev'

export default defineConfig({
  // Whether to use css reset
  importMap: '@likec4/styles',
  presets: [
    '@pandacss/preset-base',
    '@likec4/style-preset',
  ],
  jsxFramework: 'react',
  include: [
    './src/**/*.{js,jsx,ts,tsx}',
    // TODO: will be replaced with ship info
    '../diagram/src/**/*.{js,jsx,ts,tsx}',
  ],
})
```

TODO: configure PostCSS or use cli
