import { defineConfig } from 'likec4/config'
import generators from './likec4-generators'

export default defineConfig({
  name: 'dyn-config',
  title: 'Dynamic Config',
  generators,
  metadata: {
    'area': 'Multi-Projects',
  },
  styles: {
    defaults: {
      opacity: 10,
    },
  },
})
