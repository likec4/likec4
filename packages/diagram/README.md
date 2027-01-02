# `@likec4/diagram`

A React component library for rendering software architecture diagrams.\
Although you can use them directly, it is recommended to use [likec4](../likec4/) CLI to generate components from LikeC4 sources.

Install:

```bash
pnpm add @likec4/diagram
```

See:

- Docs - https://likec4.dev/tooling/react/
- Demo - https://template.likec4.dev/

Contents:

- [Model Provider](#model-provider)
- [Bundled Version](#bundled-version)
  - [LikeC4View](#likec4view)
  - [ReactLikeC4](#reactlikec4)
- [Library Version](#library-version)
  - [With Bundled Styles](#with-bundled-styles)
  - [With PandaCSS](#with-pandacss)
  - [Usage](#usage)
- [Customization](#customization)
  - [UI slots (experimental)](#ui-slots-experimental)
  - [Node renderer](#custom-node-renderer)
  - [Styles](#custom-styles)

## Model Provider

Diagram requires instance of `LikeC4Model.Layouted` to render.\
You need to prepare it and wrap your diagram with`LikeC4ModelProvider` component.

See [📖 Documentation](https://likec4.dev/tooling/react/#likec4modelprovider) for examples.

## Bundled version

### LikeC4View

The easiest way to use this package is the `LikeC4View` component.\
It renders inside shadow DOM and has its own styles.

```tsx
import { LikeC4ModelProvider, LikeC4View } from '@likec4/diagram'
/**
 * See https://likec4.dev/tooling/react/#likec4modelprovider
 */
import { likec4model } from './likec4-model.ts'

function App() {
  return (
    <LikeC4ModelProvider likec4model={likec4model}>
      <LikeC4View
        viewId="index1"
        onNodeClick={(nodeId) => console.log(nodeId)}
      />

      <LikeC4View viewId="index2" />
    </LikeC4ModelProvider>
  )
}
```

See [LikeC4ViewProps](./src/LikeC4View.tsx) for available props.

You may need to import icons, if you use built-in node renderers.

```tsx
import { type ElementIconRenderer, LikeC4ModelProvider, LikeC4View } from '@likec4/diagram'
import { lazy, Suspense } from 'react'

// Better to lazy load icons, bundle is quite large at the moment
const Icon = lazy(() => import('@likec4/icons/all').then((m) => ({ default: m.IconRenderer })))

const IconRenderer: ElementIconRenderer = (props) => {
  return (
    <Suspense>
      <Icon {...props} />
    </Suspense>
  )
}

function App() {
  return (
    <LikeC4ModelProvider likec4model={likec4model}>
      <LikeC4View
        viewId="index1"
        renderIcon={IconRenderer}
      />
    </LikeC4ModelProvider>
  )
}
```

### ReactLikeC4

`LikeC4View` renders views from your model, and allows exploring in the popup browser.
Component works in most usecases, but if you need more - use `ReactLikeC4`:

```tsx
import { ReactLikeC4, LikeC4ModelProvider } from '@likec4/diagram'

function App() {
  const [viewId, setViewId] = useState('index')
  return (
    <LikeC4ModelProvider likec4model={likec4model}>
      <ReactLikeC4
        viewId={viewId}
        pannable
        zoomable={false}
        keepAspectRatio
        showNavigationButtons
        enableDynamicViewWalkthrough={false}
        enableElementDetails
        enableRelationshipDetails
        showDiagramTitle={false}
        onNavigateTo={setViewId}
        onNodeClick={...}
      />
    </LikeC4ModelProvider>
  )
}
```

### `likec4/react`

If you already use the [`likec4`](https://www.npmjs.com/package/likec4) package, you do not need to install this one:
`likec4/react` exports everything from `@likec4/diagram` and `@likec4/diagram/custom`.

## Library version

If you want to use package as a library, you have to install dependencies and prepare CSS.

Library uses [Mantine](https://mantine.dev). If you already use it and have `MantineProvider` on the scope - LikeC4Diagram will use it. Otherwise, it will wrap itself with `MantineProvider`.

Even if you are not planning to use Mantine in your app, its styles are required for the diagrams to work (don't worry, Mantine is tree-shakable).

Here are the options:

### With bundled styles

1. Complete styles

   ```css
   @import '@likec4/diagram/styles.css'
   ```

   This includes all styles, including [Mantine](https://mantine.dev) styles.

2. If you are using Mantine

   ```css
   @layer reset, base, mantine, xyflow, tokens, recipes, utilities;
   @import "@mantine/core/styles.layer.css";
   @import "@likec4/diagram/styles-min.css";
   ```

   > [!IMPORTANT]
   > Layers order is important.

3. Font.\
   LikeC4Diagram uses [`IBM Plex Sans Variable`](https://fontsource.org/fonts/ibm-plex-sans) by default.\
   You can import it from [fontsource](https://fontsource.org/fonts/ibm-plex-sans) or any other CDN, bundle, or import:

   ```css
   @import '@likec4/diagram/styles-font.css'
   ```

   > [!NOTE]
   > This stylesheet loads font from FontSource

### With PandaCSS

The preset requires Panda CSS 2. If you use Panda CSS 1, upgrade to Panda CSS 2 before you add it.

```bash
pnpm add @likec4/styles @likec4/style-preset @pandacss/preset-base
```

Configure your `panda.config.ts`:

```ts
import { defineConfig } from '@pandacss/dev'

export default defineConfig({
  include: [
    'src/**/*.{ts,tsx}',
    // Include likec4 diagram source code to get the styles
    './node_modules/@likec4/diagram/panda.buildinfo.json',
  ],
  importMap: [
    '@likec4/styles',
  ],
  presets: [
    '@pandacss/preset-base',
    '@likec4/style-preset',
  ],
  theme: {
    extend: {
      // Here you can override/extend the theme
    },
  },
})
```

You global CSS should look like this:

```css
@layer reset, base, mantine, xyflow, tokens, recipes, utilities;
@import "@mantine/core/styles.layer.css";
@import "@likec4/diagram/styles-xyflow.css";
@import "@likec4/diagram/styles-font.css";
```

Check [PandaCSS](https://panda-css.com) docs for full setup instructions.

### Usage

Same as [ReactLikeC4](#reactlikec4), but import from `@likec4/diagram`:

```tsx
import { LikeC4Diagram } from '@likec4/diagram'

function App() {
  const [viewId, setViewId] = useState('index')
  // Get instance of view
  const view = likec4model.view(viewId).$view
  return (
    <LikeC4Diagram
      view={view} 
      pannable
      zoomable={false}
      keepAspectRatio
      showNavigationButtons
      enableDynamicViewWalkthrough={false}
      enableElementDetails
      enableRelationshipDetails
      showDiagramTitle={false}
      onNavigateTo={setViewId}
      onNodeClick={...}
    />
  )
}
```

You can render any component inside `LikeC4Diagram`:

```tsx
import { LikeC4Diagram, LikeC4ModelProvider } from '@likec4/diagram'
import { Panel, ViewportPortal } from '@xyflow/react'

function App() {
  return (
    <LikeC4Diagram>
      <YourComponent />

      {/* You can use components from xyflow  */}
      <Panel position="top">
        <p>Your component as a panel</p>
        <a href="https://reactflow.dev/examples">Check examples</a>
      </Panel>

      <ViewportPortal>
        <div
          style={{
            transform: 'translate(100px, 100px)',
            position: 'absolute',
          }}>
          This div is positioned at [100, 100] on the diagram canvas
        </div>
      </ViewportPortal>
    </LikeC4Diagram>
  )
}
```

### Manual layout controls

Use `useDiagramCompareLayout` in a component rendered inside `LikeC4Diagram`
to place the built-in manual-layout behavior in custom application chrome. The
hook provides comparison availability and activity, drift reasons, the current
layout type, whether the latest model can be applied, and the corresponding
actions.

```tsx
import { LikeC4Diagram, useDiagramCompareLayout } from '@likec4/diagram'

function LayoutControls() {
  const [state, actions] = useDiagramCompareLayout()

  if (!state.isEnabled) {
    return null
  }

  return (
    <div>
      <button onClick={() => actions.toggleCompare()}>
        {state.isActive ? 'Stop comparing' : 'Compare with latest'}
      </button>
      <button
        disabled={state.layout === 'auto' ||
          !state.canApplyLatest ||
          !state.hasEditor ||
          !state.isEditable}
        onClick={actions.applyLatestToManual}
      >
        Apply latest
      </button>
      <button onClick={actions.resetManualLayout}>Reset manual layout</button>
    </div>
  )
}

function App() {
  return (
    <LikeC4Diagram
      view={view}
      onLayoutTypeChange={setLayoutType}
    >
      <LayoutControls />
    </LikeC4Diagram>
  )
}
```

The hook reuses the same controller as LikeC4's built-in compare panel. It
requires comparison to be enabled for the diagram and an editor provider for
actions that modify a saved manual layout.

## Customization

There are three customization layers:

1. **UI slots** — replace or wrap shell components (`LikeC4Diagram`, logos, …) via `createCustomization`
2. **Markdown rendering** — override how Markdown values are converted to HTML with `markdownToHtml` in `createCustomization`
3. **Node renderers** — customize how individual diagram nodes are drawn via `renderNodes`

### UI slots (experimental)

> [!WARNING]
> Experimental API — slot names and helper signatures may change.

Wrap your diagram tree with the provider returned by `createCustomization`, and define overrides with `customizeComponents`.

- **replace** — provide a component with the same props as the slot
- **wrap** — use `wrap` from `customizeComponents`; your component receives `{ Original, ...props }`

```tsx
import { LikeC4ModelProvider, LikeC4View } from '@likec4/diagram'
import { createCustomization, customizeComponents } from '@likec4/diagram/custom'

const Customization = createCustomization({
  components: customizeComponents(({ wrap }) => ({
    // Replace the logo SVG entirely
    Logo: (props) => (
      <svg {...props}>
        <text>Brand</text>
      </svg>
    ),
    // Wrap the diagram to inject default props
    LikeC4View: wrap(({ Original, ...props }) => <Original {...props} pannable={false} />),
  })),
})

function App() {
  return (
    <Customization>
      <LikeC4ModelProvider likec4model={likec4model}>
        <LikeC4View viewId="index" />
      </LikeC4ModelProvider>
    </Customization>
  )
}
```

Registered slots today: `LikeC4Diagram`, `LikeC4View`, `ReactLikeC4`, `Logo`, `LogoIcon`, `ElementShape`.

Call `createCustomization` at module scope, not during render.

When using the bundled React package, import the same helpers from `likec4/react`.

### Custom node renderer

LikeC4Diagram can use custom node renderers.\
Compose custom nodes renderers using primitives from `@likec4/diagram/custom`.\
See [customNodes.tsx](./src/custom/customNodes.tsx) for examples.

```tsx
import { LikeC4Diagram } from '@likec4/diagram'
import {
  ElementActions,
  ElementData,
  ElementDetailsButtonWithHandler,
  elementNode,
  ElementNodeContainer,
  ElementShape,
  ElementToolbar,
  IfNotReadOnly,
} from '@likec4/diagram/custom'
import { IconPlus } from '@tabler/icons-react'

const renderNodes = {
  element: elementNode(({ nodeProps, nodeModel }) => (
    <ElementNodeContainer nodeProps={nodeProps}>
      <ElementShape {...nodeProps} />
      <ElementData {...nodeProps} />
      <ElementActions
        {...nodeProps}
        extraButtons={[
          {
            key: 'plus',
            icon: <IconPlus />,
            onClick: () => console.log('extra'),
          },
        ]}
      />
      <div style={{ position: 'absolute', bottom: 0 }}>
        {nodeModel.element.getMetadata('your-attr')}
      </div>
    </ElementNodeContainer>
  )),
}

function App() {
  return (
    <LikeC4Diagram
      view={view}
      renderNodes={renderNodes}
    />
  )
}
```

> [!IMPORTANT]
> Try to keep node renderers referentially stable.

### Custom styles

LikeC4Diagram uses [PandaCSS](https://panda-css.com) for styling. You can use it to customize the styles.

TODO: add example

## Local Development

Use [packages/likec4](../likec4/) workspace

## Getting help

We are always happy to help you get started:

- [Join Discord community](https://discord.gg/86ZSpjKAdA) – it is the easiest way to get help
- [GitHub Discussions](https://github.com/likec4/likec4/discussions) – ask anything about the project or give feedback

## Contributors

<a href="https://github.com/likec4/likec4/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=likec4/likec4" />
</a>

[Become a contributor](../../CONTRIBUTING.md)

## Support development

LikeC4 is a MIT-licensed open source project with its ongoing development made possible entirely by your support.\
If you like the project, please consider contributing financially to help grow and improve it.\
You can support us via [OpenCollective](https://opencollective.com/likec4) or [GitHub Sponsors](https://github.com/sponsors/likec4).

## License

This project is released under the [MIT License](LICENSE)
