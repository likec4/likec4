import type { LikeC4ViewModel } from '@likec4/core/model'
import type { aux, ProcessedView } from '@likec4/core/types'
import { computeColorValues, LikeC4Styles } from '@likec4/core/styles'
import { test, vi } from 'vitest'
import {
  fakeComputedView3Levels,
  fakeComputedViewWithAllShapes,
  fakeComputedViewWithGroups,
  fakeDiagram,
  fakeDiagram2,
} from '../__mocks__/data'
import { mockModelStyles, withEdgeStyles } from '../__mocks__/view-model'
import { generateMermaid } from './generate-mmd'

const mockViewModel = vi.fn(function($view: ProcessedView) {
  return {
    titleOrId: $view.title || $view.id,
    $view: withEdgeStyles($view),
    $model: mockModelStyles,
  } as unknown as LikeC4ViewModel<aux.Unknown>
})

test('generate mermaid - fakeDiagram', ({ expect }) => {
  expect(generateMermaid(mockViewModel(fakeDiagram))).toMatchSnapshot()
})

test('generate mermaid - fakeDiagram2', ({ expect }) => {
  expect(generateMermaid(mockViewModel(fakeDiagram2))).toMatchSnapshot()
})

test('generate mermaid - fakeComputedView 3 Levels', ({ expect }) => {
  expect(generateMermaid(mockViewModel(fakeComputedView3Levels))).toMatchSnapshot()
})

test('generate mermaid - AllShapes', ({ expect }) => {
  expect(generateMermaid(mockViewModel(fakeComputedViewWithAllShapes))).toMatchSnapshot()
})

test('generate mermaid - view with group', ({ expect }) => {
  const mmd = generateMermaid(mockViewModel(fakeComputedViewWithGroups))
  expect(mmd).toMatchSnapshot()
  expect(mmd).not.toContain('@gr1')
  expect(mmd).toContain('subgraph _gr1["`Infra`"]')
  expect(mmd).toContain('_gr1.Auth@{ shape: rectangle, label: "Auth" }')
  expect(mmd).toContain('_gr1.Portal@{ shape: rectangle, label: "Portal" }')
  expect(mmd).toContain('App -. "`signs in`" .-> _gr1.Auth')
})

test('generate mermaid - group without a title', ({ expect }) => {
  const view = {
    ...fakeComputedViewWithGroups,
    nodes: fakeComputedViewWithGroups.nodes.map(node => node.id === '@gr1' ? { ...node, title: '' } : node),
  } as ProcessedView
  // Mermaid fails to parse an empty markdown string
  expect(generateMermaid(mockViewModel(view))).toContain('subgraph _gr1["` `"]')
})

test('generate mermaid - element colors as classDef and class', ({ expect }) => {
  const [root, ...children] = fakeComputedViewWithAllShapes.nodes
  const view = {
    ...fakeComputedViewWithAllShapes,
    nodes: [root, ...children.map((node, index) => ({ ...node, color: index % 2 === 0 ? 'amber' : 'green' }))],
  } as ProcessedView
  const { amber, green } = LikeC4Styles.DEFAULT.theme.colors
  const mmd = generateMermaid(mockViewModel(view))
  expect(mmd).toContain(
    `classDef amber fill:${amber.elements.fill},stroke:${amber.elements.stroke},color:${amber.elements.hiContrast}`,
  )
  expect(mmd).toContain('class Root.El1,Root.El3,Root.El5,Root.El7,Root.El9,Root.El11 amber')
  expect(mmd).toContain(
    `classDef green fill:${green.elements.fill},stroke:${green.elements.stroke},color:${green.elements.hiContrast}`,
  )
  // Root.El2 is the person shape, an icon whose label sits outside the fill: it keeps Mermaid's colors
  expect(mmd).toContain('class Root.El4,Root.El6,Root.El8,Root.El10 green')
  // A subgraph keeps Mermaid's own style: only leaf nodes get a class
  expect(mmd).not.toMatch(/class [^\n]*\bRoot\b(?!\.)/)
})

test('generate mermaid - custom colors get distinct class names, never Mermaid\'s default', ({ expect }) => {
  const [root, ...children] = fakeComputedViewWithAllShapes.nodes
  const colors = ['brand-blue', 'brand_blue', 'default']
  const view = {
    ...fakeComputedViewWithAllShapes,
    nodes: [root, ...children.map((node, index) => ({ ...node, color: colors[index % colors.length] }))],
  } as ProcessedView
  const $styles = LikeC4Styles.from(undefined, {
    'brand-blue': computeColorValues('#1d4ed8'),
    'brand_blue': computeColorValues('#60a5fa'),
    'default': computeColorValues('#f59e0b'),
  })
  const mmd = generateMermaid({
    titleOrId: view.title || view.id,
    $view: withEdgeStyles(view),
    $model: { $styles },
  } as unknown as LikeC4ViewModel<aux.Unknown>)
  expect(mmd).toContain(`classDef brand_blue fill:${$styles.colors('brand-blue').elements.fill},`)
  expect(mmd).toContain(`classDef brand_blue_2 fill:${$styles.colors('brand_blue').elements.fill},`)
  expect(mmd).toContain(`classDef default_2 fill:${$styles.colors('default').elements.fill},`)
  expect(mmd).not.toMatch(/classDef default /)
})

test('generate mermaid - relationship line and color as arrow and linkStyle', ({ expect }) => {
  const [solid, dashed, dotted] = fakeComputedViewWithAllShapes.edges
  const view = {
    ...fakeComputedViewWithAllShapes,
    edges: [
      { ...solid, line: 'solid', color: 'red' },
      { ...dashed, line: 'dashed', color: 'gray' },
      { ...dotted, line: 'dotted', color: 'red' },
    ],
  } as ProcessedView
  const { red, gray } = LikeC4Styles.DEFAULT.theme.colors
  const mmd = generateMermaid(mockViewModel(view))
  expect(mmd).toContain('Root.El1 -- "`With \'Label\'`" --> Root.El2')
  expect(mmd).toContain('Root.El5 -.-> Root.El6')
  // Edges of one style share a statement, addressed by the order they are printed in
  expect(mmd).toContain(`linkStyle 0,2 stroke:${red.relationships.line}\n`)
  expect(mmd).toContain(`linkStyle 1 stroke:${gray.relationships.line},stroke-dasharray:8 4\n`)
})

test('generate mermaid - ids with the same Mermaid name get unique names', ({ expect }) => {
  const node = (id: string, title: string) => ({
    id,
    parent: null,
    children: [],
    title,
    shape: 'rectangle',
    color: 'primary',
  })
  const view = {
    ...fakeDiagram,
    nodes: [
      node('shop', 'Shop'),
      node('order-service', 'Order service'),
      node('order_service', 'Legacy order service'),
    ],
    edges: [
      {
        ...fakeDiagram.edges[0],
        id: 'shop:order-service',
        source: 'shop',
        target: 'order-service',
        label: 'places orders',
      },
      {
        ...fakeDiagram.edges[0],
        id: 'order-service:order_service',
        source: 'order-service',
        target: 'order_service',
        label: 'syncs to',
      },
    ],
  } as unknown as ProcessedView
  const mmd = generateMermaid(mockViewModel(view))
  expect(mmd).toContain('Order_service@{ shape: rectangle, label: "Order service" }')
  expect(mmd).toContain('Order_service2@{ shape: rectangle, label: "Legacy order service" }')
  expect(mmd).toMatch(/Shop .* Order_service\n/)
  expect(mmd).toMatch(/Order_service .* Order_service2\n/)
})

test('generate mermaid - backticks and double quotes in markdown string labels', ({ expect }) => {
  const view = {
    ...fakeComputedViewWithGroups,
    nodes: fakeComputedViewWithGroups.nodes.map(node =>
      node.children.length > 0 ? { ...node, title: 'The `infra` "zone"' } : node
    ),
    edges: fakeComputedViewWithGroups.edges.map(edge => ({ ...edge, label: 'calls `POST /login`' })),
  } as ProcessedView
  const mmd = generateMermaid(mockViewModel(view))
  expect(mmd).toContain(`subgraph _gr1["\`The 'infra' 'zone'\`"]`)
  expect(mmd).toContain(`App -. "\`calls 'POST /login'\`" .-> _gr1.Auth`)
})

test('generate mermaid - double quotes in node labels', ({ expect }) => {
  const [node] = fakeDiagram.nodes
  const titles = ['19" rack', 'the "main" rack', 'Files in C:\\', 'C:\\"data"']
  const view = {
    ...fakeDiagram,
    nodes: titles.map((title, i) => ({ ...node, id: `n${i}`, parent: null, children: [], shape: 'rectangle', title })),
    edges: [],
  } as unknown as ProcessedView
  const mmd = generateMermaid(mockViewModel(view))
  expect(mmd).toContain('N0@{ shape: rectangle, label: "19\\u0022 rack" }')
  expect(mmd).toContain('N1@{ shape: rectangle, label: "the \\u0022main\\u0022 rack" }')
  expect(mmd).toContain('N2@{ shape: rectangle, label: "Files in C:\\\\" }')
  expect(mmd).toContain('N3@{ shape: rectangle, label: "C:\\\\\\u0022data\\u0022" }')
})
