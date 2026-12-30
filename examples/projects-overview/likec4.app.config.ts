import { defineAppConfig } from 'likec4/config'

export default defineAppConfig({
  projectsOverview: {
    exclude: { by: 'kind', values: ['metamodel'] },
    groupBy: {
      by: 'area',
      colors: {
        Storefront: 'sky',
        Sales: 'blue',
        Fulfilment: 'amber',
        Payments: 'green',
        Data: 'indigo',
        Platform: 'slate',
      },
    },
    order: ['Storefront', 'Sales', 'Fulfilment', 'Payments', 'Data', 'Platform'],
    colorBy: {
      by: 'lifecycle',
      colors: { live: 'green', beta: 'amber', legacy: 'red' },
    },
    routing: 'ortho',
  },
})
