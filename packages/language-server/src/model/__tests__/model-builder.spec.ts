// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { Element, ViewId } from '@likec4/core'
import {
  type ViewRulePredicate,
  isViewRulePredicate,
  ModelRelationExpr,
} from '@likec4/core'
import { viewsWithReadableEdges, withReadableEdges } from '@likec4/core/compute-view'
import { keys, values } from 'remeda'
import { describe } from 'vitest'
import { test } from '../../test'

const it = test

describe('LikeC4ModelBuilder', () => {
  it('builds model with colors and shapes', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element component
      element user {
        style {
          shape person
        }
      }
    }
    model {
      customer = user 'Customer'
      component system
      spa = component 'SPA' {
        style {
          shape browser
        }
      }
      mobile = component 'Mobile' {
        style {
          color green
          shape mobile
        }
      }
    }
    `)
    expect(diagnostics).to.be.empty

    const model = await buildModel()
    expect(model).to.be.an('object').and.to.haveOwnProperty('elements')

    const elements = model.elements as Record<string, Element>
    expect(elements).toMatchObject({
      customer: {
        kind: 'user',
        style: {
          shape: 'person',
        },
        title: 'Customer',
      },
      system: {
        kind: 'component',
        title: 'system',
      },
      spa: {
        kind: 'component',
        style: {
          shape: 'browser',
        },
        title: 'SPA',
      },
      mobile: {
        kind: 'component',
        style: {
          shape: 'mobile',
          color: 'green',
        },
        title: 'Mobile',
      },
    })
    expect(elements['customer']).not.toHaveProperty('color')
    expect(elements['system']).not.toHaveProperty('shape')
    expect(elements['system']).not.toHaveProperty('color')
  })

  it('builds model with description, summary and technology', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element component
      element user {
        style {
          shape person
          opacity 40%
        }
      }
    }
    model {
      user client
      component system {
        backend = component 'Backend' {
          technology 'NodeJS'
          summary 'Backend summary'

          style {
            color secondary
            border dashed
          }
        }
        component frontend {
          description 'Frontend description'

          style {
            color: muted
            shape: browser
          }

          this -> backend 'requests'

          client -> it
        }
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    expect(model.elements).toMatchObject({
      'client': {
        kind: 'user',
        style: {
          shape: 'person',
        },
        title: 'client',
      },
      'system.backend': {
        title: 'Backend',
        technology: 'NodeJS',
        summary: { txt: 'Backend summary' },
        style: {
          color: 'secondary',
        },
      },
      'system.frontend': {
        description: { txt: 'Frontend description' },
        style: {
          color: 'muted',
          shape: 'browser',
        },
      },
    })
    expect(model.elements['client']).not.to.have.property('description')
    expect(model.elements['client']).not.to.have.property('technology')
    expect(model.elements['system.backend']).not.to.have.property('description')
    expect(model.elements['system.frontend']).not.to.have.property('technology')
    expect(viewsWithReadableEdges(model)).toMatchSnapshot()
  })

  it('builds model with tags', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element component
      tag tag1
      tag tag2
      element tagged {
        #tag1
      }
    }
    model {
      component system1
      component system2 {
        #tag1
      }
      tagged system3 
      tagged system4 {
        #tag2
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    expect(model.elements).toMatchObject({
      system1: {
        kind: 'component',
      },
      system2: {
        kind: 'component',
        tags: ['tag1'],
      },
      system3: {
        kind: 'tagged',
        tags: ['tag1'],
      },
      system4: {
        kind: 'tagged',
        tags: ['tag1', 'tag2'],
      },
    })
    expect(model.elements['system1']).not.to.have.property('tags')
  })

  it('builds model with metadata', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element component
    }
    model {
      component system1
      component system2 {
        metadata {
          version '1.1.1'
        }
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    expect(model.elements).toMatchObject({
      system1: {
        kind: 'component',
      },
      system2: {
        kind: 'component',
        metadata: {
          version: '1.1.1',
        },
      },
    })
  })

  it('builds model with group metadata key', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element system
    }
    model {
      system test {
        metadata {
          team 'team name'
          _group '_group name'
          group 'group name'
          other 'other name'
        }
      }
      system skipped {
        metadata {
          group 'other group'
        }
      }
    }
    views {
      view index {
        include * where metadata.group is 'group name'
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    expect(model.elements).toMatchObject({
      test: {
        kind: 'system',
        metadata: {
          team: 'team name',
          _group: '_group name',
          group: 'group name',
          other: 'other name',
        },
      },
    })
    const indexView = model.views['index' as ViewId]!
    expect(indexView.nodes.map(node => node.id)).toStrictEqual(['test'])
  })

  it('filters by metadata values with escaped quotes and backslashes', async ({ expect, t }) => {
    // the LikeC4 generator writes such values escaped (generators/src/likec4/operators/expressions.ts)
    const { validate, buildModel } = t
    const { diagnostics } = await validate(String.raw`
    specification {
      element system
    }
    model {
      a = system {
        metadata {
          label 'say "hi"'
          path 'C:\\temp\\'
        }
      }
      b = system {
        metadata {
          label 'other'
          path 'x'
        }
      }
    }
    views {
      view byLabel {
        include * where metadata.label is "say \"hi\""
      }
      view byPath {
        include * where metadata.path is "C:\\temp\\"
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model.elements['a']!.metadata).toEqual({ label: 'say "hi"', path: 'C:\\temp\\' })
    expect(model.views['byLabel' as ViewId]!.nodes.map(node => node.id)).toStrictEqual(['a'])
    expect(model.views['byPath' as ViewId]!.nodes.map(node => node.id)).toStrictEqual(['a'])
  })

  it('builds model with array metadata using array syntax', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element component
    }
    model {
      component system1 {
        metadata {
          tags ['tag1', 'tag2', 'tag3']
          version '1.1.1'
          environments ['dev', 'staging', 'prod']
        }
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    expect(model.elements).toMatchObject({
      system1: {
        kind: 'component',
        metadata: {
          tags: ['tag1', 'tag2', 'tag3'],
          version: '1.1.1',
          environments: ['dev', 'staging', 'prod'],
        },
      },
    })
  })

  it('builds model with mixed array and single metadata values', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element component
    }
    model {
      component system1 {
        metadata {
          tags ['primary', 'backend']
          version '2.0.0'
          owner 'team-a'
          owner 'team-b'
          ports ['8080', '9090', '3000']
        }
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    expect(model.elements).toMatchObject({
      system1: {
        kind: 'component',
        metadata: {
          tags: ['primary', 'backend'],
          version: '2.0.0',
          owner: ['team-a', 'team-b'],
          ports: ['8080', '9090', '3000'],
        },
      },
    })
  })

  it('builds model with mixed array and single of same name and merges metadata values', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element component
    }
    model {
      component system1 {
        metadata {
          tags ['primary', 'backend']
          version '2.0.0'
          owner ['team-a', 'team-b']
          owner 'team-c'
          ports ['8080', '9090', '3000']
        }
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    expect(model.elements).toMatchObject({
      system1: {
        kind: 'component',
        metadata: {
          tags: ['primary', 'backend'],
          version: '2.0.0',
          owner: ['team-a', 'team-b', 'team-c'],
          ports: ['8080', '9090', '3000'],
        },
      },
    })
  })

  it('builds model with icon', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { errors, warnings } = await validate(`
    specification {
      element component
      element system {
        style {
          icon https://system1.png
        }
      }
    }
    model {
      system system1
      system system2 {
        // override icon
        style {
          icon tech:react
        }
      }
      system system3 {
        // override icon
        icon tech:astro
      }
      component component1 {
        icon https://component.png
        style {
          icon https://ignored.png
        }
      }
    }
    `)
    expect(errors).toHaveLength(0)
    expect(warnings).toEqual([
      'Redundant as icon defined on element',
    ])
    const model = await buildModel()
    expect(model).toHaveProperty('elements', expect.any(Object))
    expect(model.elements).toMatchObject({
      system1: {
        kind: 'system',
        style: {
          icon: 'https://system1.png',
        },
      },
      system2: {
        kind: 'system',
        style: {
          icon: 'tech:react',
        },
      },
      system3: {
        kind: 'system',
        style: {
          icon: 'tech:astro',
        },
      },
      component1: {
        kind: 'component',
        style: {
          icon: 'https://component.png',
        },
      },
    })
  })

  it('builds model with default values', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { errors, warnings } = await validate(`
    specification {
      element component
      element system {
        title "system title"
        description "system description"
        link https://old-likec4.dev
      }
    }
    model {
      system system1
      // override title
      system system2 "system2 new title"
      system system3 {
        // override description
        description "system3 new description"
        // override link
        link https://likec4.dev
        system systemInside {
          // override description
          description "systemInside new description"
        }
      }
      component component1
    }
    `)
    expect(errors).toHaveLength(0)
    expect(warnings).toHaveLength(0)
    const model = await buildModel()
    expect(model).toHaveProperty('elements', expect.any(Object))
    expect(model.elements).toMatchObject({
      system1: {
        kind: 'system',
        title: 'system title',
        description: { txt: 'system description' },
        links: [
          { url: 'https://old-likec4.dev' },
        ],
      },
      system2: {
        kind: 'system',
        title: 'system2 new title',
        description: { txt: 'system description' },
        links: [
          { url: 'https://old-likec4.dev' },
        ],
      },
      system3: {
        kind: 'system',
        title: 'system title',
        description: { txt: 'system3 new description' },
        links: [
          { url: 'https://likec4.dev' },
        ],
      },
      'system3.systemInside': {
        kind: 'system',
        title: 'system title',
        description: { txt: 'systemInside new description' },
        links: [
          { url: 'https://old-likec4.dev' },
        ],
      },
      component1: {
        kind: 'component',
      },
    })
    expect(model.elements['component1']).not.to.have.property('links')
  })

  it('builds model and give default name for index view', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element system
    }
    model {
      system system1
    }
    views {
      view index {
        include *
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    expect(model.views).toHaveProperty('index')

    const indexView = model.views['index' as ViewId]!
    expect(indexView.id).toEqual('index')
    expect(indexView.title).toEqual('Landscape view')
    expect(indexView.nodes).to.be.an('array').that.has.length(1)
    expect(indexView.edges).to.be.an('array').that.is.empty
  })

  it('builds model with extend', async ({ expect, t }) => {
    const { addDocument, validateAll, buildModel } = t
    await addDocument(`
      specification {
        element component
        element user
        tag deprecated
      }
      model {
        user client
        component system {
          backend = component
          component frontend
        }
      }
    `)
    await addDocument(`
      model {
        extend system.backend {
          component api
        }
        system.frontend -> api 'requests'
        client -> system.frontend {
          title 'opens'
        }
      }
      views {
        view index {
          title 'Index'
          include *
        }

        view v1 of api {
          include *
          autoLayout LeftRight
        }

        view frontend of system.frontend {
          include *
        }
      }
    `)
    const { errors } = await validateAll()
    expect(errors).to.be.empty
    const model = await buildModel()
    expect(model).toBeDefined()
    expect(model.elements).toMatchObject({
      'client': {
        kind: 'user',
      },
      'system.backend.api': {
        kind: 'component',
      },
    })
    expect(keys(model.relations)).toHaveLength(2)

    // 3 explicit views (implicitViews is disabled by default)
    expect(keys(model.views)).toHaveLength(3)
    expect(model.views).toMatchObject({
      index: {
        id: 'index',
        title: 'Index',
        autoLayout: { direction: 'TB' },
      },
      v1: {
        id: 'v1',
        viewOf: 'system.backend.api',
        title: 'api',
        autoLayout: { direction: 'LR' },
      },
    })
    expect(model.views['index' as ViewId]).not.toHaveProperty('viewOf')
    expect(viewsWithReadableEdges(model)).toMatchSnapshot()
  })

  it('builds model and views with links', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element component
      tag v2
    }
    model {
      component system1 {
        #v2
      }
      component system2 {
        link ./samefolder.js
        link ./sub/folder.js#L1-2
        link ../dir/another.js?query=1
        link /workspace-root
        link /root/another.js#L2

        link https://example1.com 'component link title'

        -> system1
      }
    }
    views {
      view index {
        title 'Index'
        include *
      }
      view withLinks {
        #v2
        description 'View with links'
        link https://example1.com
        link https://example2.com/ 'view link title'
        link ./samefolder.html
        include *
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = viewsWithReadableEdges(await buildModel())
    expect(model).toBeDefined()
    expect(model.elements).toMatchObject({
      system1: {
        kind: 'component',
        tags: ['v2'],
      },
      system2: {
        kind: 'component',
        links: [
          { url: './samefolder.js', relative: 'src/samefolder.js' },
          { url: './sub/folder.js#L1-2', relative: 'src/sub/folder.js#L1-2' },
          { url: '../dir/another.js?query=1', relative: 'dir/another.js?query=1' },
          { url: '/workspace-root', relative: 'workspace-root' },
          { url: '/root/another.js#L2', relative: 'root/another.js#L2' },
          { url: 'https://example1.com', title: 'component link title' },
        ],
      },
    })
    expect(model.elements['system1']).not.to.have.property('links')
    expect(model.elements['system2']).not.to.have.property('tags')

    expect(model.views).toMatchObject({
      index: {
        id: 'index',
        title: 'Index',
        description: null,
        tags: null,
        links: null,
        // docUri: document.uri.toString()
      },
      withLinks: {
        id: 'withLinks',
        title: null,
        description: { txt: 'View with links' },
        tags: ['v2'],
        links: [
          { url: 'https://example1.com' },
          { url: 'https://example2.com/', title: 'view link title' },
          { url: './samefolder.html', relative: 'src/samefolder.html' },
        ],
        // docUri: 'file:///test/workspace/src/1.c4'
      },
    })
  })

  it('records the declaring document as a project-relative source path for resolved links', async ({ expect, create }) => {
    const { addDocument, validateAll, buildModel } = create({ workspace: 'file:///test/workspace' })
    await addDocument(
      `
      specification {
        element component {
          link ./kind.ts
        }
        relationship uses {
          link ../shared/uses.ts
        }
      }
    `,
      'spec/spec.c4',
    )
    await addDocument(
      `
      model {
        component app {
          link ../shared/app.ts#L10-L30
          link @shared/util.ts
          link https://example.com
          link /root/link
        }
        component backend
        component plain
        app .uses backend {
          link ./rel.ts
        }
        backend .uses plain
      }
    `,
      'model/app.c4',
    )
    await addDocument(
      `
      model {
        extend app {
          link ./extended.ts
        }
      }
    `,
      'extend/extra.c4',
    )

    const { errors } = await validateAll()
    expect(errors).toHaveLength(0)
    const model = await buildModel()

    expect(model.elements['app']?.links).toEqual([
      {
        url: '../shared/app.ts#L10-L30',
        relative: 'src/shared/app.ts#L10-L30',
        sourcePath: 'src/model/app.c4',
        sourceProjectId: 'default',
      },
      { url: '@shared/util.ts', sourcePath: 'src/model/app.c4', sourceProjectId: 'default' },
      { url: 'https://example.com' },
      { url: '/root/link', relative: 'root/link' },
      {
        url: './extended.ts',
        relative: 'src/extend/extended.ts',
        sourcePath: 'src/extend/extra.c4',
        sourceProjectId: 'default',
      },
    ])
    expect(model.elements['plain']?.links).toEqual([
      { url: './kind.ts', relative: 'src/spec/kind.ts', sourcePath: 'src/spec/spec.c4', sourceProjectId: 'default' },
    ])

    const relationLinks = Object.values(model.relations).map(r => r.links)
    expect(relationLinks).toContainEqual([
      {
        url: './rel.ts',
        relative: 'src/model/rel.ts',
        sourcePath: 'src/model/app.c4',
        sourceProjectId: 'default',
      },
    ])
    expect(relationLinks).toContainEqual([
      {
        url: '../shared/uses.ts',
        relative: 'src/shared/uses.ts',
        sourcePath: 'src/spec/spec.c4',
        sourceProjectId: 'default',
      },
    ])

    // model data must not carry resolved absolute paths or machine-specific URIs
    const serialized = JSON.stringify(model)
    expect(serialized).not.toContain('file:///test/workspace')
    expect(serialized).not.toContain('"resolved"')
  })

  it('builds model with relative links inside virtual workspace', async ({ expect, create }) => {
    const { addDocument, validateAll, buildModel } = create({ workspace: 'vscode-vfs://host/virtual' })
    // vscode-vfs://host/virtual/src/index.c4
    await addDocument(
      `
      specification {
        element component
      }
      model {
        component sys1 {
          link ./samefolder.js
          link ./sub/folder.js#L1-2
          link ../dir/another.js
          link /workspace-root
        }
      }
      views {
        view index {
          link ./samefolder.c4
          include *
        }
      }
    `,
      'index.c4',
    )

    // vscode-vfs://host/virtual/src/subdir/doc2.c4
    await addDocument(
      `
      model {
        component sys2 {
          link ./samefolder.c4
          link ../sys2.c4
          link /workspace-root
        }
      }
      views {
        view sys2 of sys2 {
          link ./doc2.html
          include *
        }
      }
    `,
      'subdir/doc2.c4',
    )

    const { errors } = await validateAll()

    expect(errors).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    expect(model.elements).toMatchObject({
      sys1: {
        links: [
          { url: './samefolder.js', relative: 'src/samefolder.js' },
          { url: './sub/folder.js#L1-2', relative: 'src/sub/folder.js#L1-2' },
          { url: '../dir/another.js', relative: 'dir/another.js' },
          { url: '/workspace-root' },
        ],
      },
      sys2: {
        links: [
          { url: './samefolder.c4', relative: 'src/subdir/samefolder.c4' },
          { url: '../sys2.c4', relative: 'src/sys2.c4' },
          { url: '/workspace-root' },
        ],
      },
    })
    const views = model.views as Record<string, any>
    expect(views['index']).toMatchObject({
      links: [{ url: './samefolder.c4', relative: 'src/samefolder.c4' }],
      // docUri: 'vscode-vfs://host/virtual/src/index.c4',
      sourcePath: 'src/index.c4',
    })
    expect(views['sys2']).toMatchObject({
      links: [{ relative: 'src/subdir/doc2.html' }],
      // docUri: 'vscode-vfs://host/virtual/src/subdir/doc2.c4',
      sourcePath: 'src/subdir/doc2.c4',
    })
  })

  it('build model and views have correct relative paths', async ({ expect, create }) => {
    const { addDocument, validateAll, buildModel } = create({ workspace: 'vscode-vfs://host/virtual' })
    // vscode-vfs://host/virtual/src/index.c4
    await addDocument(
      `
      specification {
        element component
      }
      model {
        component sys1 {
          link ./samefolder.c4
        }
      }
      views {
        view index {
          link ./samefolder.c4
          include *
        }
      }
    `,
      'index.c4',
    )

    // vscode-vfs://host/virtual/src/subdir/doc2.c4
    await addDocument(
      `
      model {
        component sys2 {
          link ./samefolder.c4
          link ../sys2.c4
        }
      }
      views {
        view sys2 of sys2 {
          link ./doc2.html
          include *
        }
      }
    `,
      'subdir/doc2.c4',
    )

    // vscode-vfs://host/virtual/src/a/b/c/doc3.c4
    await addDocument(
      `
      model {
        component sys3 {
          link ./samefolder.c4
          link ../../../sys3.c4
        }
      }
      views {
        view sys3 of sys3 {
          link ./sys3/index.html
          include *
        }
      }
    `,
      'a/b/c/doc3.c4',
    )

    const { errors } = await validateAll()

    expect(errors).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    expect(model.elements).toMatchObject({
      sys1: {
        links: [{ relative: 'src/samefolder.c4' }],
      },
      sys2: {
        links: [
          { relative: 'src/subdir/samefolder.c4' },
          { relative: 'src/sys2.c4' },
        ],
      },
      sys3: {
        links: [
          { relative: 'src/a/b/c/samefolder.c4' },
          { relative: 'src/sys3.c4' },
        ],
      },
    })
    const views = model.views as Record<string, any>
    expect(views['index']).toMatchObject({
      links: [{ relative: 'src/samefolder.c4' }],
      // docUri: 'vscode-vfs://host/virtual/src/index.c4',
      sourcePath: 'src/index.c4',
    })
    expect(views['index']).not.toHaveProperty('docUri')
    expect(views['sys2']).toMatchObject({
      links: [{ relative: 'src/subdir/doc2.html' }],
      // docUri: 'vscode-vfs://host/virtual/src/subdir/doc2.c4',
      sourcePath: 'src/subdir/doc2.c4',
    })
    expect(views['sys3']).toMatchObject({
      links: [{ relative: 'src/a/b/c/sys3/index.html' }],
      // docUri: 'vscode-vfs://host/virtual/src/a/b/c/doc3.c4',
      sourcePath: 'src/a/b/c/doc3.c4',
    })
  })

  it('builds model with relationship spec and tag', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element person
      relationship async
      tag next
    }
    model {
      person user1
      person user2

      user1 -[async]-> user2 #next
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    expect(values(model.relations)[0]).toMatchObject({
      source: {
        model: 'user1',
      },
      target: {
        model: 'user2',
      },
      kind: 'async',
      tags: ['next'],
    })
    expect(viewsWithReadableEdges(model)).toMatchSnapshot()
  })

  it('builds model with relationship spec with technology', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element person
      relationship async {
        technology 'Async'
      }
    }
    model {
      person user1
      person user2

      user1 .async user2
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    expect(values(model.relations)[0]).toMatchObject({
      source: {
        model: 'user1',
      },
      target: {
        model: 'user2',
      },
      kind: 'async',
      technology: 'Async',
    })
    expect(viewsWithReadableEdges(model)).toMatchSnapshot()
  })

  it('builds model with relationship spec with title, description and link', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element person
      relationship async {
        title 'Asynchronous'
        description 'Async communication'
        link https://example.com/async
      }
    }
    model {
      person user1
      person user2

      user1 .async user2
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    expect(values(model.relations)[0]).toMatchObject({
      source: {
        model: 'user1',
      },
      target: {
        model: 'user2',
      },
      kind: 'async',
      title: 'Asynchronous',
      description: { txt: 'Async communication' },
      links: [{ url: 'https://example.com/async' }],
    })
  })

  it('relationship own properties override specification defaults', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element person
      relationship async {
        title 'Asynchronous'
        description 'Async communication'
      }
    }
    model {
      person user1
      person user2

      user1 .async user2 'explicit title' {
        description 'explicit description'
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(values(model.relations)[0]).toMatchObject({
      kind: 'async',
      title: 'explicit title',
      description: { txt: 'explicit description' },
    })
  })

  // Deployment relations inherit spec title automatically (parser omits unset title)
  it('builds deployment relationship inheriting title from specification', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element component
      relationship async {
        title 'Asynchronous'
      }
      deploymentNode node
    }
    model {
      component sys
    }
    deployment {
      node n1 {
        sys1 = instanceOf sys
      }
      node n2 {
        sys2 = instanceOf sys
      }

      n1 .async n2
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(values(model.deployments.relations)[0]).toMatchObject({
      kind: 'async',
      title: 'Asynchronous',
    })
  })

  it('builds model with relationship spec defining tags', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element person
      relationship async {
        #tcp
      }
      tag tcp
    }
    model {
      person user1
      person user2

      user1 .async user2
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(values(model.relations)[0]).toMatchObject({
      kind: 'async',
      tags: ['tcp'],
    })
  })

  it('merges relationship spec tags with own tags (unique)', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element person
      relationship async {
        #tcp
      }
      tag tcp
      tag next
    }
    model {
      person user1
      person user2

      user1 .async user2 {
        #next #tcp
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(values(model.relations)[0]).toMatchObject({
      kind: 'async',
      tags: ['tcp', 'next'],
    })
  })

  it('relationship spec tags work in view predicates', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element person
      relationship async {
        #tcp
      }
      tag tcp
    }
    model {
      person user1
      person user2
      person user3

      user1 .async user2
      user1 -> user3 'untagged'
    }
    views {
      view test1 {
        include * -> * where tag is #tcp
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    const view = model.views['test1' as ViewId]!
    expect(view.edges).toHaveLength(1)
    const nodeIds = view.nodes.map(n => n.id)
    expect(nodeIds).toEqual(expect.arrayContaining(['user1', 'user2']))
    expect(nodeIds).not.toContain('user3')
  })

  it('builds deployment relationship inheriting tags from specification', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element component
      relationship async {
        #tcp
      }
      tag tcp
      deploymentNode node
    }
    model {
      component sys
    }
    deployment {
      node n1 {
        sys1 = instanceOf sys
      }
      node n2 {
        sys2 = instanceOf sys
      }

      n1 .async n2
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(values(model.deployments.relations)[0]).toMatchObject({
      kind: 'async',
      tags: ['tcp'],
    })
  })

  it('builds model with styled relationship', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element person
    }
    model {
      person user1
      person user2
      user1 -> user2 {
        style {
          color red
          line dotted
          head diamond
          tail none
        }
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    const edge = values(model.relations)[0]
    expect(edge).toMatchObject({
      title: '',
      source: {
        model: 'user1',
      },
      target: {
        model: 'user2',
      },
      color: 'red',
      line: 'dotted',
      head: 'diamond',
      tail: 'none',
    })
    expect(edge).not.toHaveProperty('description')
    expect(edge).not.toHaveProperty('technology')
    expect(viewsWithReadableEdges(model)).toMatchSnapshot()
  })

  it('builds model with relationship with properties', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element person
    }
    model {
      person user1
      person user2
      user1 -> user2 {
        title 'calls'
        technology 'NodeJS'
        description 'description'
        style {
          color red
          line dotted
          head diamond
          tail none
        }
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    expect(values(model.relations)[0]).toMatchObject({
      source: {
        model: 'user1',
      },
      target: {
        model: 'user2',
      },
      title: 'calls',
      technology: 'NodeJS',
      description: { txt: 'description' },
      color: 'red',
      line: 'dotted',
      head: 'diamond',
      tail: 'none',
    })
  })

  it('builds model and view with customized element', async ({ expect, t }) => {
    const { validate, buildModel, services } = t
    const { diagnostics } = await validate(`
    specification {
      element component
    }
    model {
      component system1
      component system2 {
        -> system1
      }
    }
    views {
      view index {
        include *,
          system1 with {
            description 'Custom description'
            notes 'Custom note'
            navigateTo index
            color amber
          }
      }
      view system1 of system1 {
        include *,
          system2 with {
            title 'Custom'
            navigateTo system1
          }
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)

    // Check that computeView method does not change navigateTo
    const indexView = await services.likec4.ModelBuilder.computeModel().then(m => m.view('index').$view)
    let system1Node = indexView!.nodes.find(n => n.id === 'system1')
    expect(system1Node).toMatchObject({
      title: 'system1',
      description: { txt: 'Custom description' },
      notes: { txt: 'Custom note' },
      navigateTo: 'index',
    })

    // Check buildModel
    const { views } = await buildModel()
    expect(views).toHaveProperty('index')
    expect(views).toHaveProperty('system1')

    system1Node = views['index' as ViewId]!.nodes.find(n => n.id === 'system1')!
    expect(system1Node).toBeDefined()
    expect(system1Node.description).toEqual({ txt: 'Custom description' })
    expect(system1Node.notes).toEqual({ txt: 'Custom note' })
    expect(system1Node.navigateTo).toEqual('index')
    expect(system1Node.color).toEqual('amber')

    const system2Node = views['system1' as ViewId]!.nodes.find(n => n.id === 'system2')
    expect(system2Node).toMatchObject({
      title: 'Custom',
      navigateTo: 'system1',
    })
  })

  it('builds model and dynamic view with notes', async ({ expect, t }) => {
    const { validate, buildModel, services } = t
    const { diagnostics } = await validate(`
    specification {
      element component
    }
    model {
      component system1
      component system2
      component system3
    }
    views {
      dynamic view index {
       system1 -> system2
       parallel {
         system1 -> system3 "label1" {
           notes "Note 1"
         }
         system2 -> system3 {
           notes """
           **Notes** support markdown syntax
           """
         }
       }
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)

    // Check that computeView method does not change navigateTo
    const indexView = await services.likec4.ModelBuilder.computeModel().then(m => m.view('index').$view)
    const [step1, step2, step3] = indexView!.edges

    expect(step1).not.toHaveProperty('notes')
    expect(step1).toHaveProperty('label', null)

    expect(step2).toHaveProperty('notes', { txt: 'Note 1' })
    expect(step2).toHaveProperty('label', 'label1')

    expect(step3).toHaveProperty('notes', { md: '**Notes** support markdown syntax' })
    expect(step3).toHaveProperty('label', null)
  })

  it('builds relations with links', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element component
    }
    model {
      component system1
      component system2 {
        -> system1 {
          link ./samefolder.html
          link https://example1.com 'example 1'
        }
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    const relations = values(model.relations)
    expect(relations).toHaveLength(1)
    expect(relations[0]).toMatchObject({
      source: {
        model: 'system2',
      },
      target: {
        model: 'system1',
      },
      links: [
        { url: './samefolder.html', relative: 'src/samefolder.html' },
        { url: 'https://example1.com', title: 'example 1' },
      ],
    })
  })

  it('builds relations with metadata', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element component
    }
    model {
      component system1
      component system2 {
        -> system1 {
          metadata {
            rps '100'
            messageSize '10'
          }
        }
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    const relations = values(model.relations)
    expect(relations).toHaveLength(1)
    expect(relations[0]).toMatchObject({
      source: {
        model: 'system2',
      },
      target: {
        model: 'system1',
      },
      metadata: {
        rps: '100',
        messageSize: '10',
      },
    })
  })

  it('builds relations with array metadata', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element component
    }
    model {
      component system1
      component system2 {
        -> system1 {
          metadata {
            protocols ['http', 'grpc']
            rps '100'
            ports ['8080', '9090']
          }
        }
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    const relations = values(model.relations)
    expect(relations).toHaveLength(1)
    expect(relations[0]).toMatchObject({
      source: {
        model: 'system2',
      },
      target: {
        model: 'system1',
      },
      metadata: {
        protocols: ['http', 'grpc'],
        rps: '100',
        ports: ['8080', '9090'],
      },
    })
  })

  it('builds relations with title, description and technology', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element component
    }
    model {
      component system1
      component system2 {
        -> system1 'uses' 'desc'
        -> system1 'uses' 'desc' 'http'
      }
      component system3 {
        -> system2 'uses' {
          description 'desc2'
        }
        -> system2 'uses' 'desc1' {
          description 'desc2'
          technology 'http'
        }
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model).toBeDefined()
    const relations = values(model.relations)
    expect(relations).toEqual([
      expect.objectContaining({
        source: {
          model: 'system2',
        },
        target: {
          model: 'system1',
        },
        title: 'uses',
        description: { txt: 'desc' },
      }),
      expect.objectContaining({
        source: {
          model: 'system2',
        },
        target: {
          model: 'system1',
        },
        title: 'uses',
        description: { txt: 'desc' },
        technology: 'http',
      }),
      expect.objectContaining({
        source: {
          model: 'system3',
        },
        target: {
          model: 'system2',
        },
        title: 'uses',
        description: { txt: 'desc2' },
      }),
      expect.objectContaining({
        source: {
          model: 'system3',
        },
        target: {
          model: 'system2',
        },
        title: 'uses',
        description: { txt: 'desc1' },
        technology: 'http',
      }),
    ])
    expect(relations[0]).not.toHaveProperty('technology')
    expect(relations[2]).not.toHaveProperty('technology')
  })

  it('builds elements with custom size', async ({ expect, t }) => {
    const { validate, buildModel } = t
    await validate(`
    specification {
      element component
      element small {
        style {
          size small
        }
      }
      element large {
        style {
          size large
        }
      }
    }
    model {
      component c1
      component c2 {
        style {
          size large
        }
      }
      small sm
      large lg
      small smOverride {
        style {
          size medium
        }
      }
    }
    `)
    const model = await buildModel()
    expect(model.elements).toMatchObject({
      c1: {
        kind: 'component',
        style: {},
      },
      c2: {
        kind: 'component',
        style: {
          size: 'lg',
        },
      },
      sm: {
        kind: 'small',
        style: {
          size: 'sm',
        },
      },
      lg: {
        kind: 'large',
        style: {
          size: 'lg',
        },
      },
      smOverride: {
        kind: 'small',
        style: {
          size: 'md',
        },
      },
    })
  })

  it('builds elements with fixed sizing', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element component {
        style {
          sizing fixed
        }
      }
    }
    model {
      component c1
      component c2 {
        style {
          sizing auto
        }
      }
      component fixed
    }
    views {
      view index {
        include *
        style c1 {
          sizing auto
        }
        include c2 with {
          sizing fixed
        }
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model.elements).toMatchObject({
      c1: { style: { sizing: 'fixed' } },
      c2: { style: { sizing: 'auto' } },
      fixed: { style: { sizing: 'fixed' } },
    })
    const nodes = model.views['index' as ViewId]!.nodes
    expect(nodes.find(n => n.id === 'c1')?.style.sizing).toBe('auto')
    expect(nodes.find(n => n.id === 'c2')?.style.sizing).toBe('fixed')
  })

  it('includes both sides of inout relation', async ({ expect, t }) => {
    const { validate, services } = t
    const { errors, warnings } = await validate(`
      specification {
          element sys
          tag tobe
      }
      model {
          sys sys1
          sys sys2
          sys sys3

          sys1 -> sys2 {
              #tobe
          }
          sys2 -> sys3
      }
      views {
          view index {
              include
                  *,
                  -> sys2 -> where tag is #tobe with {
                      color red
                  },
                  -> sys2 -> where tag is not #tobe with {
                      color green
                  }
          }
      }
    `)
    expect(errors).toEqual([])
    expect(warnings).toEqual([])

    const model = await services.likec4.ModelBuilder.computeModel()
    const indexView = withReadableEdges(model.view('index').$view)

    expect(indexView.nodes.map(x => x.id)).toStrictEqual(['sys1', 'sys2', 'sys3'])
    expect(indexView.edges.map(x => [x.id, x.color])).toStrictEqual([['sys1:sys2', 'red'], ['sys2:sys3', 'green']])
  })

  it('assigns tag colors', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { errors, warnings } = await validate(`
      specification {
        element system
        tag tag1
        tag tag2 {
          color #3094FEB9
        }
        tag tag3
      }
    `)
    expect(errors).toEqual([])
    expect(warnings).toEqual([])
    const model = await buildModel()
    expect(model.specification).toEqual({
      customColors: {},
      deployments: {},
      elements: {
        system: {
          style: {},
        },
      },
      relationships: {},
      tags: {
        tag1: {
          color: 'tomato',
        },
        tag2: {
          color: '#3094FEB9',
        },
        tag3: {
          color: 'grass',
        },
      },
    })
  })

  it('outputs metadata keys from elements and relations', async ({ expect, t }) => {
    const { validate, buildModel } = t
    await validate(`
    specification {
      deploymentNode node
      element component
    }
    model {
      component c1 {
        metadata {
          key1 "value1"
        }
      }
      component c2 {
        -> c1 {
          metadata {
            key2 "value2"
          }
        }
      }
    }
    deployment {
      node dev {
        metadata {
          key3 "value2"
        }
        instanceOf c1 {
          metadata {
            key4 "value4"
          }
        }
      }
    }
    `)
    const model = await buildModel()
    expect(model.specification).toEqual({
      customColors: {},
      elements: {
        component: {
          style: {},
        },
      },
      relationships: {},
      deployments: {
        node: { style: {} },
      },
      tags: {},
      metadataKeys: ['key1', 'key2', 'key3', 'key4'],
    })
  })

  it('builds relationship spec with multiple', async ({ expect, t }) => {
    const { validate, buildModel } = t
    const { diagnostics } = await validate(`
    specification {
      element system
      relationship async {
        multiple true
      }
    }
    model {
      system s1
      system s2
      s1 -[async]-> s2
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildModel()
    expect(model.specification.relationships).toMatchObject({
      async: {
        multiple: true,
      },
    })
  })

  it('applies custom relation properties in deployment views', async ({ expect, t }) => {
    const { validate, buildLikeC4Model } = t
    const { diagnostics } = await validate(`
    specification {
      element component
      deploymentNode node
    }
    model {
      a = component 'A'
      b = component 'B'
      a -> b 'Logical title'
    }
    deployment {
      node env {
        node n1 {
          i1 = instanceOf a
        }
        node n2 {
          i2 = instanceOf b
        }
      }
    }
    views {
      deployment view instances {
        include env.**
        include env.n1.i1 -> env.n2.i2 with {
          title 'HTTPS'
          color red
          line dotted
          technology 'TLS'
        }
      }
      deployment view nodes {
        include env.n1 -> env.n2 with {
          title 'HTTPS'
        }
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildLikeC4Model()
    const [instancesEdge] = model.view('instances').edges()
    expect(instancesEdge?.$edge).toMatchObject({
      label: 'HTTPS',
      color: 'red',
      line: 'dotted',
      technology: 'TLS',
    })
    const nodesEdges = [...model.view('nodes').edges()].map(e => e.$edge)
    expect(nodesEdges).toHaveLength(1)
    expect(nodesEdges[0]).toMatchObject({
      source: 'env.n1',
      target: 'env.n2',
      label: 'HTTPS',
    })
  })

  it('builds autoLayout spacing of element, dynamic and deployment views', async ({ expect, t }) => {
    const { validate, buildLikeC4Model } = t
    const { diagnostics } = await validate(`
    specification {
      element component
      deploymentNode node
    }
    model {
      a = component 'A'
      b = component 'B'
      a -> b
    }
    deployment {
      node env {
        instanceOf a
        instanceOf b
      }
    }
    views {
      view index {
        include *
        autoLayout TopBottom 120 110 80
      }
      view twoValues {
        include *
        autoLayout TopBottom 120 110
      }
      dynamic view flow {
        a -> b
        autoLayout LeftRight 120 110 80 ortho
      }
      deployment view infra {
        include env.**
        autoLayout TopBottom 120 110 80
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildLikeC4Model()
    expect(model.view('index').$view.autoLayout).toEqual({
      direction: 'TB',
      rankSep: 120,
      nodeSep: 110,
      compoundSep: 80,
    })
    expect(model.view('twoValues').$view.autoLayout).toEqual({
      direction: 'TB',
      rankSep: 120,
      nodeSep: 110,
    })
    expect(model.view('flow').$view).toMatchObject({
      routing: 'ortho',
      autoLayout: { direction: 'LR', rankSep: 120, nodeSep: 110, compoundSep: 80 },
    })
    expect(model.view('infra').$view.autoLayout).toEqual({
      direction: 'TB',
      rankSep: 120,
      nodeSep: 110,
      compoundSep: 80,
    })
  })

  it('uses relationship kind style for dynamic view steps', async ({ expect, t }) => {
    const { validate, buildLikeC4Model } = t
    const { diagnostics } = await validate(`
    specification {
      element system
      relationship async {
        description 'Asynchronous'
        color red
        line dotted
        head diamond
      }
    }
    model {
      system s1
      system s2
    }
    views {
      dynamic view flow {
        s1 -[async]-> s2
      }
    }
    `)
    expect(diagnostics).toHaveLength(0)
    const model = await buildLikeC4Model()
    // relationship kind specification is flat (as declared in core types)
    expect(model.specification.relationships['async']).toEqual({
      description: { txt: 'Asynchronous' },
      color: 'red',
      line: 'dotted',
      head: 'diamond',
    })
    const view = model.view('flow')
    const [edge] = view.edges()
    expect(edge?.$edge).toMatchObject({
      color: 'red',
      line: 'dotted',
      head: 'diamond',
    })
  })

  it('parses include with multiple true', async ({ expect, t }) => {
    const { parse, services } = t
    const langiumDocument = await parse(`
      specification {
        element e
        relationship r
      }
      model {
        e a
        e b
        a -[r]-> b
      }
      views {
        view index {
          include a -> b with { multiple true }
        }
      }
    `)

    const doc = services.likec4.ModelParser.parse(langiumDocument)
    const rules = doc.c4Views[0]?.rules!
    const includeRule = rules[0] as ViewRulePredicate
    const withPredicate = includeRule.include?.[0] as ModelRelationExpr.Custom

    expect(isViewRulePredicate(includeRule)).toBe(true)
    expect(ModelRelationExpr.isCustom(withPredicate)).toBe(true)
    expect(withPredicate.customRelation).toMatchObject({
      multiple: true,
    })
  })

  it('parses include with multiple false', async ({ expect, t }) => {
    const { parse, services } = t
    const langiumDocument = await parse(`
      specification {
        element e
        relationship r
      }
      model {
        e a
        e b
        a -[r]-> b
      }
      views {
        view index {
          include a -> b with { multiple false }
        }
      }
    `)

    const doc = services.likec4.ModelParser.parse(langiumDocument)
    const rules = doc.c4Views[0]?.rules!
    const includeRule = rules[0] as ViewRulePredicate
    const withPredicate = includeRule.include?.[0] as ModelRelationExpr.Custom

    expect(isViewRulePredicate(includeRule)).toBe(true)
    expect(ModelRelationExpr.isCustom(withPredicate)).toBe(true)
    expect(withPredicate.customRelation).toMatchObject({
      multiple: false,
    })
  })
})
