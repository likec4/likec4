import type { ResolvedLikeC4AppOptions } from '../app-options'
import type { VirtualModule } from './_shared'
import { logGenerating } from '../logger'

export function createAppConfigModule(
  { webcomponentPrefix, title, useHashHistory, theme, tryNext }: ResolvedLikeC4AppOptions,
): VirtualModule {
  return {
    name: 'app-config',
    async load() {
      logGenerating('app-config')
      const code = `
export let ComponentName = {
  View: ${JSON.stringify(webcomponentPrefix + '-view')},
  Browser: ${JSON.stringify(webcomponentPrefix + '-browser')},
}

let BASE = import.meta.env.BASE_URL
if (!BASE.endsWith('/')) {
  BASE = BASE + '/'
}

export let pageTitle = ${JSON.stringify(title)}
export let useHashHistory = ${useHashHistory}

export let basepath = useHashHistory ? '/' : BASE

export let isDevelopment = import.meta.env.DEV

export let tryNext = ${tryNext}

export let defaultTheme = ${JSON.stringify(theme ?? 'auto')}

export let krokiD2SvgUrl = import.meta.env.VITE_KROKI_D2_SVG_URL || 'https://kroki.io/d2/svg'
export let krokiPumlSvgUrl = import.meta.env.VITE_KROKI_PUML_SVG_URL
  || import.meta.env.VITE_KROKI_D2_SVG_URL?.replace('/d2/svg', '/plantuml/svg')
  || 'https://kroki.io/plantuml/svg'

`
      return {
        code,
        moduleType: 'js',
        moduleSideEffects: false,
      }
    },
  }
}
