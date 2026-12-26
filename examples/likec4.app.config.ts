import { defineAppConfig } from 'likec4/config'

export default defineAppConfig({
  projectsOverview: {
    groupBy: {
      by: 'area',
      colors: {
        'Multi-Projects': 'primary',
        Storefront: 'sky',
        Sales: 'blue',
        Fulfilment: 'amber',
        Payments: 'green',
        Data: 'indigo',
        Platform: 'slate',
      },
    },
    colorBy: {
      by: 'lifecycle',
      colors: {
        live: 'green',
        beta: 'amber',
        legacy: 'red',
      },
    },
  },
  tryNext: true,
})
