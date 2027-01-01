// SPDX-License-Identifier: MIT
//
// Copyright (c) 2023-2026 Denis Davydkov
// Copyright (c) 2026 NVIDIA CORPORATION & AFFILIATES. All rights reserved.
//
// Portions of this file have been modified by NVIDIA CORPORATION & AFFILIATES.

import type { LikeC4ProjectJsonConfig } from '@likec4/config'
import type { Fqn, ProjectId } from '@likec4/core'
import type { LogRecord } from '@likec4/log'
import type { LikeC4LangiumDocument } from '../ast'
import { configureLogger, getNoopSink } from '@likec4/log'
import { DocumentState, TextDocument, UriUtils } from 'langium'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { URI } from 'vscode-uri'
import { createMultiProjectTestServices, mockMethod } from '../test'
import { ProjectFolder } from './Project'

const isWin = process.platform === 'win32'

const configAt = (path: string) => ({
  configUri: UriUtils.joinPath(URI.file(`/test/workspace/src`), path, '.likec4rc'),
})
const folderAt = (path: string) => ({
  folderUri: UriUtils.joinPath(URI.file(`/test/workspace/src`), path),
})

let shouldResetLogger = false

function captureLogRecords(): LogRecord[] {
  const records = [] as LogRecord[]
  shouldResetLogger = true
  configureLogger<'console' | 'capture'>({
    sinks: {
      capture: record => records.push(record),
      console: getNoopSink(),
    },
    loggers: [
      {
        category: 'likec4',
        sinks: ['capture'],
        lowestLevel: 'warning',
      },
    ],
  })
  return records
}

function overlappingAreaWarnings(records: LogRecord[]): LogRecord[] {
  return records.filter(record => String(record.rawMessage).includes('Files in overlapping areas'))
}

describe('ProjectsManager', () => {
  afterEach(() => {
    if (shouldResetLogger) {
      shouldResetLogger = false
      configureLogger()
    }
  })

  it('should assign likec4ProjectId to docs', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({
      project1: {
        'specs': `
          specification {
            element component
          }
          model {
            component c1
          }
        `,
        'model': `
          model {
            component c2
          }
        `,
      },
      project2: {
        'specs': `
          specification {
            element component
          }
          model {
            component c1
          }
        `,
      },
    })
    const { projects, addDocumentOutside, validateAll } = t

    const { errors, warnings } = await validateAll()
    expect(errors).toHaveLength(0)
    expect(warnings).toHaveLength(0)

    expect(projects.project1.specs).toHaveProperty('likec4ProjectId', 'project1')
    expect(projects.project1.model).toHaveProperty('likec4ProjectId', 'project1')
    expect(projects.project2.specs).toHaveProperty('likec4ProjectId', 'project2')

    const outside = await addDocumentOutside('specification { element component }')
    expect(outside).toHaveProperty('likec4ProjectId', 'default')
    await validateAll()
    expect(outside).toHaveProperty('likec4ProjectId', 'default')
  })

  describe('loadConfigFile', () => {
    it('should load config file', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services } = t

      const config: LikeC4ProjectJsonConfig = {
        name: 'test-project',
        styles: {
          defaults: {
            color: 'red',
          },
        },
      }
      const fs = services.shared.workspace.FileSystemProvider
      mockMethod(fs, 'loadProjectConfig').mockResolvedValue(config as any)

      const project = await projectsManager.registerConfigFile(
        URI.parse('file:///test/workspace/src/test-project/.likec4rc'),
      )

      expect(projectsManager.all).toEqual(['test-project', 'default'])
      expect(project?.config).toEqual(config)
      expect(project?.folder).toBe('file:///test/workspace/src/test-project/')
    })

    it.runIf(!isWin)('should fail to load config file from node_modules', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services } = t
      const fs = services.shared.workspace.FileSystemProvider
      const loadProjectConfig = mockMethod(fs, 'loadProjectConfig').mockRejectedValueOnce(
        new Error('should not be called'),
      )

      await expect(
        projectsManager.registerConfigFile(
          URI.parse('file:///test/workspace/node_modules/test-project/.likec4rc'),
        ),
      ).rejects.toThrowErrorMatchingInlineSnapshot(
        `[Error: Failed to register project config, path /test/workspace/node_modules/test-project/.likec4rc is excluded by default: "**/node_modules/**"]`,
      )

      expect(loadProjectConfig).not.toHaveBeenCalled()
    })
  })

  describe('registerProject', () => {
    it('should register project with URI and config', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      const config = {
        name: 'test-project',
      }

      await projectsManager.registerProject({
        config,
        ...folderAt('test-project'),
      })

      expect(projectsManager.all).toContain('test-project')
      const project = projectsManager.getProject('test-project' as ProjectId)
      expect(project.config).toEqual(config)
      expect(project.folderUri.toString()).toBe('file:///test/workspace/src/test-project/')
    })

    it('should register project with config file URI', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services } = t

      const config = {
        name: 'test-project',
      }
      const fs = services.shared.workspace.FileSystemProvider
      mockMethod(fs, 'loadProjectConfig').mockResolvedValue(config as any)

      const configFileUri = URI.parse('file:///test/workspace/src/test-project/.likec4rc')
      await projectsManager.registerConfigFile(configFileUri)

      expect(projectsManager.all).toContain('test-project')
      const project = projectsManager.getProject('test-project' as ProjectId)
      expect(project.config).toEqual(config)
      expect(project.folderUri.toString()).toBe('file:///test/workspace/src/test-project/')
    })

    it('should update project with registered folder URI', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      const { configUri } = configAt('test-project')

      const project1 = await projectsManager.registerProject({
        config: {
          name: 'tst',
        },
        configUri,
      })
      const project1Config = project1.config
      expect(project1Config).toEqual({
        name: 'tst',
      })
      expect(projectsManager.all).toEqual(['tst', 'default'])

      const project2 = await projectsManager.registerProject({
        config: {
          name: 'tst',
          title: 'Test Project',
        },
        configUri,
      })
      // no new project registered
      expect(projectsManager.all).toEqual(['tst', 'default'])

      // the project is replaced, the previous instance is not changed
      expect(project2).not.toBe(project1)
      expect(project2.id).toBe(project1.id)
      expect(project1.config).toBe(project1Config)
      expect(project2.config).toEqual({
        name: 'tst',
        title: 'Test Project',
      })
      expect(projectsManager.getProject(project2.id)).toBe(project2)
    })

    it('should re-register project if name is changed', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})

      const { configUri } = configAt('test-project')

      const project1 = await t.projectsManager.registerProject({
        config: {
          name: 'tst',
        },
        configUri,
      })
      const project1Config = project1.config
      expect(project1Config).toEqual({
        name: 'tst',
      })
      expect(t.projectsManager.all).toEqual(['tst', 'default'])

      const project2 = await t.projectsManager.registerProject({
        config: {
          name: 'tst2',
          title: 'Test Project',
        },
        configUri,
      })
      // no new project registered
      expect(t.projectsManager.all).toEqual(['tst2', 'default'])

      // the project is replaced, the previous instance is not changed
      expect(project2).not.toBe(project1)
      expect(project2.id).toBe('tst2')
      expect(project1.id).toBe('tst')
      expect(project1.config).toBe(project1Config)
      expect(project2.config).toEqual({
        name: 'tst2',
        title: 'Test Project',
      })
      expect(t.projectsManager.getProject(project2.id)).toBe(project2)
    })

    it.runIf(!isWin)('should fail to register project with empty name', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services } = t

      const config = {
        name: '',
      }
      const fs = services.shared.workspace.FileSystemProvider
      mockMethod(fs, 'loadProjectConfig').mockResolvedValue(config as any)

      const configFileUri = URI.parse('file:///test/workspace/src/test-project/.likec4rc')
      await expect(projectsManager.registerConfigFile(configFileUri)).rejects.toThrowErrorMatchingInlineSnapshot(
        `
        [Error: Failed to register project config /test/workspace/src/test-project/.likec4rc:
        Config validation failed:
        ✖ Project name cannot be empty
          → at name]
      `,
      )
    })

    it.runIf(!isWin)('should fail to register project with default name', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services } = t

      const config = {
        name: 'default',
      }
      const fs = services.shared.workspace.FileSystemProvider
      mockMethod(fs, 'loadProjectConfig').mockResolvedValue(config as any)

      const configUri = configAt('test-project').configUri
      await expect(projectsManager.registerConfigFile(configUri)).rejects.toThrowErrorMatchingInlineSnapshot(
        `
        [Error: Failed to register project config /test/workspace/src/test-project/.likec4rc:
        Config validation failed:
        ✖ Project name cannot be "default"
          → at name]
      `,
      )
      await expect(projectsManager.registerProject({ config, configUri })).rejects
        .toThrowErrorMatchingInlineSnapshot(
          `
        [Error: Config validation failed:
        ✖ Project name cannot be "default"
          → at name]
      `,
        )
    })

    it.runIf(process.platform !== 'win32')(
      'should fail to register project with name containing "."',
      async ({ expect }) => {
        await using t = await createMultiProjectTestServices({})
        const { projectsManager, services } = t

        const config = {
          name: 'one.two',
        }
        const fs = services.shared.workspace.FileSystemProvider
        mockMethod(fs, 'loadProjectConfig').mockResolvedValue(config as any)

        const { configUri } = configAt('test-project')
        await expect(projectsManager.registerConfigFile(configUri)).rejects.toThrowErrorMatchingInlineSnapshot(
          `
        [Error: Failed to register project config /test/workspace/src/test-project/.likec4rc:
        Config validation failed:
        ✖ Project name cannot contain ".", "@" or "#", try to use A-z, 0-9, _ and -
          → at name]
      `,
        )
        await expect(projectsManager.registerProject({ config, configUri })).rejects
          .toThrowErrorMatchingInlineSnapshot(
            `
        [Error: Config validation failed:
        ✖ Project name cannot contain ".", "@" or "#", try to use A-z, 0-9, _ and -
          → at name]
      `,
          )
      },
    )

    it('should handle duplicate project names by appending numbers', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      const config = {
        name: 'test-project',
      }
      await projectsManager.registerProject({
        config,
        ...folderAt('test-project-1'),
      })
      await projectsManager.registerProject({
        config,
        ...folderAt('test-project-2'),
      })

      expect(projectsManager.all).toEqual([
        'test-project',
        'test-project-1',
        'default',
      ])
    })
  })

  it('should handle folder URIs with and without protocol', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({})
    const { projectsManager } = t

    const config = {
      name: 'test-project',
    }

    await projectsManager.registerProject({
      config,
      ...folderAt('test-project-1'),
    })
    await projectsManager.registerProject({
      config,
      configUri: '/test/workspace/src/test-project-2/.likec4rc',
    })

    expect(projectsManager.all).toContain('test-project')
    expect(projectsManager.all).toContain('test-project-1')
    expect(projectsManager.getProject('test-project' as ProjectId).folderUri.toString()).toBe(
      'file:///test/workspace/src/test-project-1/',
    )
    expect(projectsManager.getProject('test-project-1' as ProjectId).folderUri.toString()).toBe(
      'file:///test/workspace/src/test-project-2/',
    )
  })

  describe('nested projects', () => {
    const source = `
      specification {
        element component
      }
      model {
        component c1
      }
      views {
        view index {
          include *
        }
      }
    `

    it('keeps documents of a nested project out of the parent project', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services, addDocument, validateAll } = t

      const parent = await projectsManager.registerProject({
        config: { name: 'parent' },
        ...folderAt('parent'),
      })
      const child = await projectsManager.registerProject({
        config: { name: 'child' },
        ...folderAt('parent/child'),
      })

      const parentDoc = await addDocument('parent/model.c4', source)
      const childDoc = await addDocument('parent/child/model.c4', source)

      expect(projectsManager.ownerProjectId(parentDoc)).toBe('parent')
      expect(projectsManager.ownerProjectId(childDoc)).toBe('child')
      expect(projectsManager.isIncluded(parent.id, childDoc)).toBe(false)
      expect(projectsManager.isIncluded(child.id, childDoc)).toBe(true)

      const documents = services.shared.workspace.LangiumDocuments
      expect(documents.projectDocuments(parent.id).map(d => d.uri.path)).toEqual([
        '/test/workspace/src/parent/model.c4',
      ])
      expect(documents.projectDocuments(child.id).map(d => d.uri.path)).toEqual([
        '/test/workspace/src/parent/child/model.c4',
      ])

      // same names in both projects are not duplicates
      const { errors } = await validateAll()
      expect(errors).toHaveLength(0)
    })

    it('keeps a file excluded by a nested project out of the parent project', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, addDocument } = t

      const parent = await projectsManager.registerProject({
        config: { name: 'parent' },
        ...folderAt('parent'),
      })
      const child = await projectsManager.registerProject({
        config: { name: 'child', exclude: ['excluded/'] },
        ...folderAt('parent/child'),
      })
      const excludedDoc = await addDocument('parent/child/excluded/model.c4', 'model { }')

      expect(projectsManager.isIncluded(parent.id, excludedDoc)).toBe(false)
      expect(projectsManager.isIncluded(child.id, excludedDoc)).toBe(false)
      expect(projectsManager.isExcluded(excludedDoc)).toBe(true)
    })

    it('revalidates the parent project when a nested project is added', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services, addDocument, validateAll } = t
      // a rebuild reads the text again, and the test services have no file system
      const addOpenDocument = async (path: string, text: string) => {
        const doc = await addDocument(path, text)
        services.shared.workspace.TextDocuments?.set(TextDocument.create(doc.uri.toString(), 'likec4', 1, text))
        return doc
      }

      await projectsManager.registerProject({
        config: { name: 'parent' },
        ...folderAt('parent'),
      })
      // no references between the files, so only the project change can revalidate the parent
      const parentDoc = await addOpenDocument('parent/model.c4', 'specification { element a } model { x = a }')
      await addOpenDocument('parent/child/model.c4', 'specification { element b } model { x = b }')

      const { errors } = await validateAll()
      expect(errors).toContain('Duplicate element name x')

      // validateAll would revalidate every document, so read what the rebuild left
      await projectsManager.registerProject({
        config: { name: 'child' },
        ...folderAt('parent/child'),
      })
      expect(parentDoc.diagnostics?.map(d => d.message)).toEqual([])
    })
  })

  describe('exclude paths', () => {
    it('should exclude paths', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services, addDocument } = t

      // Project A excludes the 'excluded' folder
      const projectA = await projectsManager.registerProject({
        config: {
          name: 'projectA',
          exclude: ['excluded'],
        },
        ...folderAt('projectA'),
      })

      // Add a document in projectA's folder
      const specDoc = await addDocument('projectA/specification.c4', 'specification { element component }')
      const modelDoc = await addDocument('projectA/models/model.c4', 'model { component c1 }')
      const excludedDoc = await addDocument('projectA/excluded/wrong.c4', 'model { component c2 }')

      // The excluded document should belong to projectB, not projectA
      expect(projectsManager.ownerProjectId(specDoc)).toBe('projectA')
      expect(projectsManager.ownerProjectId(modelDoc)).toBe('projectA')

      // The excluded document should belong to projectA, but be excluded
      expect(projectsManager.ownerProjectId(excludedDoc)).toBe('projectA')
      expect(projectsManager.isExcluded(excludedDoc)).toBe(true)

      // Check project documents
      const documents = services.shared.workspace.LangiumDocuments
      const projectADocs = documents.projectDocuments(projectA.id).map(d => d.uri.path)

      // ProjectA should not have the excluded document
      expect(projectADocs).toEqual([
        '/test/workspace/src/projectA/models/model.c4',
        '/test/workspace/src/projectA/specification.c4',
      ])
    })

    it('should exclude filename', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services, addDocument } = t

      // Project A excludes the 'excluded' folder
      const projectA = await projectsManager.registerProject({
        config: {
          name: 'projectA',
          exclude: ['**/wrong.c4'],
        },
        ...folderAt('projectA'),
      })

      // Add a document in projectA's folder
      const specDoc = await addDocument('projectA/specification.c4', 'specification { element component }')
      const excludedDoc1 = await addDocument('projectA/wrong.c4', 'model { component c2 }')
      const excludedDoc2 = await addDocument('projectA/nested/wrong.c4', 'model { component c2 }')

      // The excluded document should belong to projectB, not projectA
      expect(projectsManager.ownerProjectId(specDoc)).toBe('projectA')
      expect(projectsManager.isExcluded(specDoc)).toBe(false)
      // The excluded document should belong to projectA, but be excluded
      expect(projectsManager.ownerProjectId(excludedDoc1)).toBe('projectA')
      expect(projectsManager.ownerProjectId(excludedDoc2)).toBe('projectA')
      expect(projectsManager.isExcluded(excludedDoc1)).toBe(true)
      expect(projectsManager.isExcluded(excludedDoc2)).toBe(true)

      // Check project documents
      const documents = services.shared.workspace.LangiumDocuments
      const projectADocs = documents.projectDocuments(projectA.id).map(d => d.uri.path)

      // ProjectA should not have the excluded document
      expect(projectADocs).toEqual([
        '/test/workspace/src/projectA/specification.c4',
      ])
    })

    it('should exclude node_modules by default', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      const testdata = {
        'file:///test/workspace/doc.likec4': false,
        '/test/workspace/doc.likec4': false,
        'file:///test/workspace/node_modules/doc.likec4': true,
        '/test/workspace/node_modules/doc.likec4': true,
        'file:///node_modules/deep/doc.likec4': true,
      }

      Object.entries(testdata).forEach(([path, expected]) => {
        expect(projectsManager.isExcluded(path), `path: ${path} expected: ${expected}`).toEqual(expected)
      })
    })

    it('should exclude node_modules if configured', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager: pm } = t

      await pm.registerProject({
        config: {
          name: 'projectA',
          exclude: ['node_modules'],
        },
        configUri: URI.file('/test/workspace/projectA/.likec4rc'),
      })

      const testdata = {
        'file:///test/workspace/projectA/doc.likec4': false,
        '/test/workspace/projectA/doc.likec4': false,
        'file:///test/workspace/projectA/node_modules/doc.likec4': true,
        '/test/workspace/projectA/nested/node_modules/doc.likec4': true,
      }

      Object.entries(testdata).forEach(([path, expected]) => {
        expect(pm.isExcluded(path), `path: ${path}`).toBe(expected)
      })
    })

    it('should match project excludes against decoded Windows drive URI paths', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services } = t

      const projectA = await projectsManager.registerProject({
        config: {
          name: 'projectA',
          include: { paths: ['../shared'] },
          exclude: ['test.c4', '**/wrong.c4', 'node_modules', 'excluded.c4', 'bad file.c4'],
        },
        folderUri: URI.parse('file:///C%3A/repo/architecture'),
      })

      const addDocumentAt = (uri: string, input = 'model { component c }') => {
        const document = services.shared.workspace.LangiumDocumentFactory.fromString(input, URI.parse(uri))
        services.shared.workspace.LangiumDocuments.addDocument(document)
        return document
      }

      const projectDoc = addDocumentAt(
        'file:///C%3A/repo/architecture/model.c4',
        'specification { element component }',
      )
      const sameFolderExcludedDoc = addDocumentAt('file:///C%3A/repo/architecture/test.c4')
      const nestedExcludedDoc = addDocumentAt('file:///C%3A/repo/architecture/nested/wrong.c4')
      const nodeModulesDoc = addDocumentAt('file:///C%3A/repo/architecture/node_modules/pkg/model.c4')
      const includedExcludedDoc = addDocumentAt('file:///C%3A/repo/shared/excluded.c4')
      const spacedExcludedDoc = addDocumentAt('file:///C%3A/repo/architecture/my%20workspace/bad%20file.c4')

      expect(projectsManager.ownerProjectId(projectDoc)).toBe(projectA.id)
      expect(projectsManager.isIncluded(projectA.id, projectDoc)).toBe(true)
      expect(projectsManager.isExcluded(projectDoc)).toBe(false)

      for (
        const doc of [
          sameFolderExcludedDoc,
          nestedExcludedDoc,
          nodeModulesDoc,
          spacedExcludedDoc,
        ]
      ) {
        expect(projectsManager.ownerProjectId(doc)).toBe(projectA.id)
        expect(projectsManager.isExcluded(projectA.id, doc)).toBe(true)
        expect(projectsManager.isExcluded(doc)).toBe(true)
        expect(projectsManager.isIncluded(projectA.id, doc)).toBe(false)
      }
      expect(projectsManager.ownerProjectId(includedExcludedDoc)).toBe('default')
      expect(projectsManager.isExcluded(projectA.id, includedExcludedDoc)).toBe(true)
      expect(projectsManager.isExcluded(includedExcludedDoc)).toBe(true)
      expect(projectsManager.isIncluded(projectA.id, includedExcludedDoc)).toBe(false)

      const projectADocs = services.shared.workspace.LangiumDocuments.projectDocuments(projectA.id)
        .map(d => d.uri.toString())

      expect(projectADocs).toContain(projectDoc.uri.toString())
      expect(projectADocs).not.toContain(sameFolderExcludedDoc.uri.toString())
      expect(projectADocs).not.toContain(nestedExcludedDoc.uri.toString())
      expect(projectADocs).not.toContain(nodeModulesDoc.uri.toString())
      expect(projectADocs).not.toContain(includedExcludedDoc.uri.toString())
      expect(projectADocs).not.toContain(spacedExcludedDoc.uri.toString())
    })

    it('should match workspace excludes against decoded Windows drive URI paths', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager: pm, services } = t

      pm.setWorkspaceExcludePatterns([
        '/C:/repo/architecture/workspace-excluded.c4',
        '**/dist/**',
      ])
      const projectA = await pm.registerProject({
        config: { name: 'projectA' },
        folderUri: URI.parse('file:///c%3A/repo/architecture'),
      })
      const workspaceExcludedDoc = services.shared.workspace.LangiumDocumentFactory.fromString(
        'model { component c }',
        URI.parse('file:///c%3A/repo/architecture/workspace-excluded.c4'),
      )
      services.shared.workspace.LangiumDocuments.addDocument(workspaceExcludedDoc)

      expect(pm.ownerProjectId(workspaceExcludedDoc)).toBe(projectA.id)
      expect(pm.isExcludedByWorkspace(workspaceExcludedDoc.uri)).toBe(true)
      expect(pm.isExcluded(workspaceExcludedDoc)).toBe(true)
      expect(pm.isIncluded(projectA.id, workspaceExcludedDoc)).toBe(false)
      expect(pm.isExcludedByWorkspace(URI.parse('file:///c%3A/repo/architecture/dist/model.c4'))).toBe(true)
      expect(pm.isExcludedByWorkspace(URI.parse('file:///c%3A/repo/architecture/src/model.c4'))).toBe(false)
    })
  })

  describe('include paths', () => {
    it('should not warn when multiple projects share the same include path', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t
      const records = captureLogRecords()

      await projectsManager.registerProject({
        config: {
          name: 'a-project1',
          include: { paths: ['../shared'] },
        },
        folderUri: URI.parse('file:///test/workspace/src/a-project1'),
      })

      await projectsManager.registerProject({
        config: {
          name: 'a-project2',
          include: { paths: ['../shared'] },
        },
        folderUri: URI.parse('file:///test/workspace/src/a-project2'),
      })

      expect(overlappingAreaWarnings(records)).toHaveLength(0)
    })

    it('should keep warning when include paths partially overlap', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t
      const records = captureLogRecords()

      await projectsManager.registerProject({
        config: {
          name: 'a-project1',
          include: { paths: ['../shared'] },
        },
        folderUri: URI.parse('file:///test/workspace/src/a-project1'),
      })

      await projectsManager.registerProject({
        config: {
          name: 'a-project2',
          include: { paths: ['../shared/common'] },
        },
        folderUri: URI.parse('file:///test/workspace/src/a-project2'),
      })

      expect(overlappingAreaWarnings(records)).toHaveLength(1)
    })

    it('should resolve include paths relative to project folder', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      const config = {
        name: 'test-project',
        include: { paths: ['../shared', '../common/specs'] },
      }

      await projectsManager.registerProject({
        config,
        configUri: 'file:///test/workspace/src/test-project/.likec4rc',
      })

      const includePaths = projectsManager.getProject('test-project' as ProjectId).includePaths?.map(p => p.folder)
      expect(includePaths).toEqual([
        'file:///test/workspace/src/shared/',
        'file:///test/workspace/src/common/specs/',
      ])
    })

    it('should match documents from include paths to the correct project', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      // Register two projects so that unmatched docs go to 'default' instead of the only project
      await projectsManager.registerProject({
        config: {
          name: 'proj-include-test',
          include: { paths: ['../shared-include-test'] },
        },
        folderUri: URI.parse('file:///test/include-test/src/proj-include-test'),
      })

      await projectsManager.registerProject({
        config: { name: 'other-project' },
        folderUri: URI.parse('file:///test/include-test/src/other-project'),
      })

      // Document in project folder
      expect(projectsManager.ownerProjectId('file:///test/include-test/src/proj-include-test/model.c4')).toBe(
        'proj-include-test',
      )

      // Document in include path
      expect(projectsManager.ownerProjectId('file:///test/include-test/src/shared-include-test/common.c4')).toBe(
        'proj-include-test',
      )

      // Document in nested include path folder
      expect(projectsManager.ownerProjectId('file:///test/include-test/src/shared-include-test/nested/deep.c4')).toBe(
        'proj-include-test',
      )

      // Document outside both project and include paths goes to default
      expect(projectsManager.ownerProjectId('file:///test/include-test/src/unrelated/file.c4')).toBe('default')
    })

    it('should return undefined includePaths when not configured', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      await projectsManager.registerProject({
        config: { name: 'no-includes' },
        ...folderAt('no-includes'),
      })

      const project = projectsManager.getProject('no-includes' as ProjectId)
      expect(project.includePaths).toBeUndefined()
    })

    it('should not reject empty includePaths array', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      await expect(
        projectsManager.registerProject({
          config: {
            name: 'empty-includes',
            include: { paths: [] },
          },
          folderUri: '/test/workspace/src/empty-includes',
        }),
      ).resolves.toMatchObject({
        id: 'empty-includes',
      })
    })

    it('getAllIncludePaths should return all configured include paths', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      await projectsManager.registerProject({
        config: {
          name: 'project1',
          include: { paths: ['../shared1'] },
        },
        ...folderAt('project1'),
      })

      await projectsManager.registerProject({
        config: {
          name: 'project2',
          include: { paths: ['../shared2', '../common'] },
        },
        ...folderAt('project2'),
      })

      await projectsManager.registerProject({
        config: { name: 'project3' }, // No includes
        ...folderAt('project3'),
      })

      const allIncludes = projectsManager.getAllIncludePaths()
      expect(allIncludes).toHaveLength(3)
      expect(allIncludes).toContainEqual({
        projectId: 'project1',
        includePath: expect.objectContaining({
          path: '/test/workspace/src/shared1',
        }),
        includeConfig: expect.objectContaining({
          paths: ['../shared1'],
        }),
      })
      expect(allIncludes).toContainEqual({
        projectId: 'project2',
        includePath: expect.objectContaining({
          path: '/test/workspace/src/shared2',
        }),
        includeConfig: expect.objectContaining({
          paths: ['../shared2', '../common'],
        }),
      })
      expect(allIncludes).toContainEqual({
        projectId: 'project2',
        includePath: expect.objectContaining({
          path: '/test/workspace/src/common',
        }),
        includeConfig: expect.objectContaining({
          paths: ['../shared2', '../common'],
        }),
      })
    })

    it('should prioritize project folder over include paths when matching documents', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      // project2 includes project1's folder as an include path
      await projectsManager.registerProject({
        config: { name: 'project1' },
        ...folderAt('project1'),
      })

      await projectsManager.registerProject({
        config: {
          name: 'project2',
          include: { paths: ['../project1'] }, // Overlaps with project1's folder
        },
        ...folderAt('project2'),
      })

      // Documents in project1 folder should belong to project1, not project2
      // (project folder takes precedence)
      expect(projectsManager.ownerProjectId('file:///test/workspace/src/project1/model.c4')).toBe('project1')
    })

    it('should handle multiple projects sharing the same include path', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services, addDocument } = t

      // Both projects include the same shared directory
      const project1 = await projectsManager.registerProject({
        config: {
          name: 'a-project1',
          include: { paths: ['../shared'] },
        },
        folderUri: URI.parse('file:///test/workspace/src/a-project1'),
      })

      const project2 = await projectsManager.registerProject({
        config: {
          name: 'a-project2',
          include: { paths: ['../shared'] },
        },
        folderUri: URI.parse('file:///test/workspace/src/a-project2'),
      })

      const sharedDoc = await addDocument('shared/common.c4', 'specification { element component }')
      const project1Doc = await addDocument('a-project1/model.c4', 'model { component c1 }')
      const project2Doc = await addDocument('a-project2/model.c4', 'model { component c2 }')

      expect(projectsManager.ownerProjectId(project1Doc)).toBe('a-project1')
      expect(projectsManager.ownerProjectId(project2Doc)).toBe('a-project2')
      // Shared document should belong to the first project
      expect(projectsManager.ownerProjectId(sharedDoc)).toBe('a-project1')

      // Both projects should be able to access documents from the shared folder
      // when collecting their project documents
      const documents = services.shared.workspace.LangiumDocuments
      const project1Docs = documents.projectDocuments(project1.id).map(d => d.uri.path)
      const project2Docs = documents.projectDocuments(project2.id).map(d => d.uri.path)

      expect(project1Docs).toEqual([
        '/test/workspace/src/a-project1/model.c4',
        '/test/workspace/src/shared/common.c4',
      ])
      expect(project2Docs).toEqual([
        '/test/workspace/src/a-project2/model.c4',
        '/test/workspace/src/shared/common.c4',
      ])
    })

    it('should update include paths when project is reloaded with different config', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      const folderUri = URI.parse('file:///test/workspace/src/project1')

      // Initial registration with include paths
      await projectsManager.registerProject({
        config: {
          name: 'project1',
          include: { paths: ['../shared1', '../shared2'] },
        },
        folderUri,
      })

      let project = projectsManager.getProject('project1' as ProjectId)
      expect(project.includePaths).toHaveLength(2)

      // Reload with different include paths
      await projectsManager.registerProject({
        config: {
          name: 'project3',
          include: { paths: ['../new-shared'] },
        },
        folderUri,
      })

      project = projectsManager.getProject('project3' as ProjectId)
      expect(project.includePaths).toHaveLength(1)
      expect(project.includePaths![0].folder).toBe('file:///test/workspace/src/new-shared/')
    })

    it('should remove include paths when project is reloaded without includes', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      const folderUri = URI.parse('file:///test/workspace/src/project1')

      // Initial registration with include paths
      await projectsManager.registerProject({
        config: {
          name: 'project1',
          include: { paths: ['../shared'] },
        },
        ...folderAt('project1'),
      })

      let project = projectsManager.getProject('project1' as ProjectId)
      expect(project.includePaths).toHaveLength(1)

      // Reload without include paths
      await projectsManager.registerProject({
        config: { name: 'project1' },
        folderUri,
      })

      project = projectsManager.getProject('project1' as ProjectId)
      expect(project.includePaths).toBeUndefined()
    })

    it('should handle document excluded by one project but included by another', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services, addDocument } = t

      // Project A excludes the 'excluded' folder
      const projectA = await projectsManager.registerProject({
        config: {
          name: 'projectA',
          exclude: ['excluded/'],
        },
        folderUri: URI.parse('file:///test/workspace/src/projectA'),
      })

      // Project B includes the excluded folder from projectA
      const projectB = await projectsManager.registerProject({
        config: {
          name: 'projectB',
          include: { paths: ['../projectA/excluded'] },
        },
        folderUri: URI.parse('file:///test/workspace/src/projectB'),
      })

      // Add a document in projectA's excluded folder
      const excludedDoc = await addDocument('projectA/excluded/model.c4', 'model { component c1 }')
      const projectADoc = await addDocument('projectA/specification.c4', 'specification { element component }')
      const projectBDoc = await addDocument('projectB/specification.c4', 'specification { element component }')

      // The excluded document should belong to projectB, not projectA
      expect(projectsManager.ownerProjectId(projectADoc)).toBe('projectA')
      expect(projectsManager.ownerProjectId(projectBDoc)).toBe('projectB')
      // The excluded document should belong to projectA, but be excluded
      expect(projectsManager.ownerProjectId(excludedDoc)).toBe('projectA')

      expect(projectsManager.isExcluded(excludedDoc)).toBe(false)
      expect(projectsManager.isExcluded(projectA.id, excludedDoc)).toBe(true)
      expect(projectsManager.isExcluded(projectB.id, excludedDoc)).toBe(false)

      expect(projectsManager.isIncluded(projectA.id, excludedDoc)).toBe(false)
      expect(projectsManager.isIncluded(projectB.id, excludedDoc)).toBe(true)

      // Check project documents
      const documents = services.shared.workspace.LangiumDocuments
      const projectADocs = documents.projectDocuments(projectA.id).map(d => d.uri.path)
      const projectBDocs = documents.projectDocuments(projectB.id).map(d => d.uri.path)

      // ProjectA should not have the excluded document
      expect(projectADocs).toEqual([
        '/test/workspace/src/projectA/specification.c4',
      ])
      // ProjectB should have both its own document and the excluded document from projectA
      expect(projectBDocs).toEqual([
        '/test/workspace/src/projectA/excluded/model.c4',
        '/test/workspace/src/projectB/specification.c4',
      ])
    })

    it('should apply exclude patterns to documents from include paths', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services, addDocument } = t

      const projectA = await projectsManager.registerProject({
        config: {
          name: 'projectA',
          exclude: ['**/proj-template.c4**'],
        },
        folderUri: URI.parse('file:///test/workspace/src/projectA'),
      })

      const projectB = await projectsManager.registerProject({
        config: {
          name: 'projectB',
          include: { paths: ['../projectA/projects'] },
          exclude: ['**/proj-template.c4**'],
        },
        folderUri: URI.parse('file:///test/workspace/src/projectB'),
      })

      const projectADoc = await addDocument('projectA/projects/model.c4', 'specification { element component }')
      const templateDoc = await addDocument('projectA/projects/proj-template.c4', 'model { component template }')
      const projectBDoc = await addDocument('projectB/model.c4', 'model { component b }')

      expect(projectsManager.isIncluded(projectA.id, projectADoc)).toBe(true)
      expect(projectsManager.isIncluded(projectA.id, templateDoc)).toBe(false)
      expect(projectsManager.isIncluded(projectB.id, projectBDoc)).toBe(true)
      expect(projectsManager.isIncluded(projectB.id, templateDoc)).toBe(false)

      const documents = services.shared.workspace.LangiumDocuments
      const projectBDocs = documents.projectDocuments(projectB.id).map(d => d.uri.path)

      expect(projectBDocs).toEqual([
        '/test/workspace/src/projectA/projects/model.c4',
        '/test/workspace/src/projectB/model.c4',
      ])
    })

    it('should globally exclude include path documents excluded by all matching projects', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services, addDocument } = t

      const projectB = await projectsManager.registerProject({
        config: {
          name: 'projectB',
          include: { paths: ['../projectA/projects'] },
          exclude: ['**/proj-template.c4**'],
        },
        folderUri: URI.parse('file:///test/workspace/src/projectB'),
      })

      const projectADoc = await addDocument('projectA/projects/model.c4', 'specification { element component }')
      const templateDoc = await addDocument('projectA/projects/proj-template.c4', 'model { component template }')
      const projectBDoc = await addDocument('projectB/model.c4', 'model { component b }')

      expect(projectsManager.isIncluded(projectB.id, projectADoc)).toBe(true)
      expect(projectsManager.isIncluded(projectB.id, templateDoc)).toBe(false)
      expect(projectsManager.isIncluded(projectB.id, projectBDoc)).toBe(true)
      expect(projectsManager.isExcluded(templateDoc)).toBe(true)
      expect(projectsManager.isIncluded('default' as ProjectId, templateDoc)).toBe(false)

      const documents = services.shared.workspace.LangiumDocuments
      const userDocs = documents.userDocuments.map(d => d.uri.path)

      expect(userDocs).toEqual([
        '/test/workspace/src/projectA/projects/model.c4',
        '/test/workspace/src/projectB/model.c4',
      ])
    })

    it('should anchor globstar exclude patterns to project and include roots', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, addDocument } = t

      const projectA = await projectsManager.registerProject({
        config: {
          name: 'projectA',
          exclude: ['**/test/**'],
        },
        folderUri: URI.parse('file:///test/workspace/src/projectA'),
      })

      const projectB = await projectsManager.registerProject({
        config: {
          name: 'projectB',
          include: { paths: ['../shared'] },
          exclude: ['**/test/**'],
        },
        folderUri: URI.parse('file:///test/workspace/src/projectB'),
      })

      const projectDoc = await addDocument('projectA/model.c4', 'specification { element component }')
      const projectTestDoc = await addDocument('projectA/nested/test/model.c4', 'model { component ignored }')
      const includedDoc = await addDocument('shared/model.c4', 'model { component shared }')
      const includedTestDoc = await addDocument('shared/nested/test/model.c4', 'model { component ignored }')

      expect(projectsManager.isIncluded(projectA.id, projectDoc)).toBe(true)
      expect(projectsManager.isIncluded(projectA.id, projectTestDoc)).toBe(false)
      expect(projectsManager.isIncluded(projectB.id, includedDoc)).toBe(true)
      expect(projectsManager.isIncluded(projectB.id, includedTestDoc)).toBe(false)
    })
  })

  describe('Project', () => {
    it('keeps the projects that did not change', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      const parent = await projectsManager.registerProject({ config: { name: 'parent' }, ...folderAt('parent') })
      const other = await projectsManager.registerProject({ config: { name: 'other' }, ...folderAt('other') })

      const child = await projectsManager.registerProject({ config: { name: 'child' }, ...folderAt('parent/child') })

      // the nested project takes documents from the parent, so the parent is replaced
      expect(projectsManager.getProject(parent.id)).not.toBe(parent)
      expect(projectsManager.getProject(other.id)).toBe(other)
      expect(projectsManager.projects).toEqual([
        other,
        child,
        projectsManager.getProject(parent.id),
        projectsManager.getProject('default' as ProjectId),
      ])
    })

    it('answers for the projects as they were when it was created', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t
      const doc = 'file:///test/workspace/src/parent/child/model.c4'

      const before = await projectsManager.registerProject({ config: { name: 'parent' }, ...folderAt('parent') })
      expect(before.includes(doc)).toBe(true)

      await projectsManager.registerProject({ config: { name: 'child' }, ...folderAt('parent/child') })

      expect(before.includes(doc)).toBe(true)
      expect(projectsManager.getProject(before.id).includes(doc)).toBe(false)
    })

    it('tells its documents', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, addDocument } = t

      const project1 = await projectsManager.registerProject({
        config: { name: 'project1', include: { paths: ['../shared'] }, exclude: ['draft/'] },
        ...folderAt('project1'),
      })
      const project2 = await projectsManager.registerProject({
        config: { name: 'project2', include: { paths: ['../shared'] } },
        ...folderAt('project2'),
      })

      const model = await addDocument('project1/model.c4', 'model { }')
      const draft = await addDocument('project1/draft/model.c4', 'model { }')
      const shared = await addDocument('shared/spec.c4', 'specification { element component }')
      const outside = await addDocument('outside/model.c4', 'model { }')

      expect(project1.includes(model)).toBe(true)
      expect(project1.isInScope(draft)).toBe(true)
      expect(project1.excludes(draft)).toBe(true)
      expect(project1.includes(draft)).toBe(false)
      expect(project1.includes(shared)).toBe(true)
      expect(project2.includes(shared)).toBe(true)
      expect(project1.includes(outside)).toBe(false)

      expect(project1.documents.map(d => d.uri.path)).toEqual([
        '/test/workspace/src/project1/model.c4',
        '/test/workspace/src/shared/spec.c4',
      ])
      expect(project2.documents.map(d => d.uri.path)).toEqual([
        '/test/workspace/src/shared/spec.c4',
      ])

      // one owner, also for a document that several projects include, or none
      expect(projectsManager.ownerOf(shared)).toBe(project1)
      expect(projectsManager.projectsOf(shared)).toEqual([project1, project2])
      expect(projectsManager.ownerOf(draft)).toBe(project1)
      expect(projectsManager.projectsOf(draft)).toEqual([])

      const defaultProject = projectsManager.getProject('default' as ProjectId)
      expect(defaultProject.isDefault).toBe(true)
      expect(projectsManager.ownerOf(outside)).toBe(defaultProject)
      expect(projectsManager.projectsOf(outside)).toEqual([defaultProject])
      expect(defaultProject.includes(model)).toBe(false)
    })
  })

  describe('elements of a project', () => {
    const spec = `
      specification {
        element component
        deploymentNode node
      }
    `
    const fqns = (elements: { map: <T>(fn: (el: { id: string }) => T) => { toArray: () => T[] } }) =>
      elements.map(el => el.id).toArray()

    it('are the elements of its documents, also of the included ones', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, addDocument, validateAll } = t

      await projectsManager.registerProject({
        config: { name: 'one', include: { paths: ['../shared'] } },
        ...folderAt('one'),
      })
      await projectsManager.registerProject({
        config: { name: 'two', include: { paths: ['../shared'] } },
        ...folderAt('two'),
      })
      await addDocument('shared/spec.c4', spec)
      await addDocument('shared/model.c4', 'model { component common { component part } }')
      await addDocument('one/model.c4', 'model { component a { component a1 } extend common { component fromOne } }')
      await addDocument('two/model.c4', 'model { component b } deployment { node prod { instanceOf b } }')
      const { errors } = await validateAll()
      expect(errors).toEqual([])

      const one = projectsManager.getProject('one' as ProjectId)
      const two = projectsManager.getProject('two' as ProjectId)

      expect(fqns(one.elements.roots())).toEqual(['a', 'common'])
      expect(fqns(two.elements.roots())).toEqual(['common', 'b'])
      expect(fqns(one.elements.all()).sort()).toEqual(['a', 'a.a1', 'common', 'common.fromOne', 'common.part'])
      // the shared element is extended in one project only
      expect(fqns(one.elements.childrenOf('common' as Fqn))).toEqual(['common.fromOne', 'common.part'])
      expect(fqns(two.elements.childrenOf('common' as Fqn))).toEqual(['common.part'])
      expect(fqns(one.elements.uniqueDescendantsOf('a' as Fqn))).toEqual(['a.a1'])
      expect(fqns(one.elements.byFqn('common.part' as Fqn))).toEqual(['common.part'])
      expect(fqns(two.elements.byFqn('a' as Fqn))).toEqual([])

      expect(fqns(one.deployments.roots())).toEqual([])
      expect(fqns(two.deployments.roots())).toEqual(['prod'])
      expect(fqns(two.deployments.childrenOf('prod' as Fqn))).toEqual(['prod.b'])
    })

    it('follow a document that several projects include', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services, addDocument, validateAll } = t

      await projectsManager.registerProject({
        config: { name: 'one', include: { paths: ['../shared'] } },
        ...folderAt('one'),
      })
      await projectsManager.registerProject({
        config: { name: 'two', include: { paths: ['../shared'] } },
        ...folderAt('two'),
      })
      await addDocument('shared/spec.c4', spec)
      const shared = await addDocument('shared/model.c4', 'model { component common }')
      await validateAll()

      const one = projectsManager.getProject('one' as ProjectId)
      const two = projectsManager.getProject('two' as ProjectId)
      expect(fqns(one.elements.roots())).toEqual(['common'])
      expect(fqns(two.elements.roots())).toEqual(['common'])

      const text = 'model { component common component added }'
      services.shared.workspace.TextDocuments?.set(TextDocument.create(shared.uri.toString(), 'likec4', 2, text))
      await services.shared.workspace.DocumentBuilder.update([shared.uri], [])

      expect(fqns(one.elements.roots())).toEqual(['common', 'added'])
      expect(fqns(two.elements.roots())).toEqual(['common', 'added'])
    })

    it('are not the elements of a nested project', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services, addDocument, validateAll } = t
      // registering a project rebuilds its documents: the text is read again, and the test services have no file system
      const addOpenDocument = async (path: string, text: string) => {
        const doc = await addDocument(path, text)
        services.shared.workspace.TextDocuments?.set(TextDocument.create(doc.uri.toString(), 'likec4', 1, text))
      }

      const before = await projectsManager.registerProject({ config: { name: 'parent' }, ...folderAt('parent') })
      await addOpenDocument('parent/model.c4', `${spec} model { component p }`)
      await addOpenDocument('parent/child/model.c4', `${spec} model { component c }`)
      await validateAll()
      expect(fqns(before.elements.roots())).toEqual(['c', 'p'])

      const child = await projectsManager.registerProject({ config: { name: 'child' }, ...folderAt('parent/child') })

      expect(fqns(projectsManager.getProject(before.id).elements.roots())).toEqual(['p'])
      expect(fqns(child.elements.roots())).toEqual(['c'])
    })
  })

  describe('dependencies of a project', () => {
    it('resolves a name from dependencies to the project at the folder of the entry', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      const shared = await projectsManager.registerProject({ config: { name: 'shared' }, ...folderAt('libs/shared') })
      const one = await projectsManager.registerProject({
        config: { name: 'one', dependencies: { common: '../libs/shared' } },
        ...folderAt('one'),
      })
      // the same project under another name
      const two = await projectsManager.registerProject({
        config: { name: 'two', dependencies: { base: '..\\libs\\shared\\' } },
        ...folderAt('two'),
      })

      expect(one.dependency('common')).toBe(shared)
      expect(two.dependency('base')).toBe(shared)
      // the name of one project means nothing in the other
      expect(one.dependency('base')).toBeUndefined()
    })

    it('resolves a name without an entry to the project of the workspace with this id', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      const shared = await projectsManager.registerProject({ config: { name: 'shared' }, ...folderAt('shared') })
      const one = await projectsManager.registerProject({
        config: { name: 'one', dependencies: { other: '../other' } },
        ...folderAt('one'),
      })
      const plain = await projectsManager.registerProject({ config: { name: 'plain' }, ...folderAt('plain') })

      expect(one.dependency('shared')).toBe(shared)
      expect(plain.dependency('shared')).toBe(shared)
      expect(plain.dependency('unknown')).toBeUndefined()
      // the default project has no config, so it has the names of the workspace only
      expect(projectsManager.getProject('default' as ProjectId).dependency('shared')).toBe(shared)
    })

    it('prefers the entry to the project with the same name', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      await projectsManager.registerProject({ config: { name: 'shared' }, ...folderAt('shared') })
      const next = await projectsManager.registerProject({ config: { name: 'shared-next' }, ...folderAt('next') })
      const one = await projectsManager.registerProject({
        config: { name: 'one', dependencies: { shared: '../next', missing: '../nothing-here' } },
        ...folderAt('one'),
      })
      await projectsManager.registerProject({ config: { name: 'missing' }, ...folderAt('missing') })

      expect(one.dependency('shared')).toBe(next)
      // an entry that leads to no project is not looked up by name
      expect(one.dependency('missing')).toBeUndefined()
    })

    it('follows the projects', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      const one = await projectsManager.registerProject({
        config: { name: 'one', dependencies: { common: '../shared' } },
        ...folderAt('one'),
      })
      expect(one.dependency('common')).toBeUndefined()

      const shared = await projectsManager.registerProject({ config: { name: 'shared' }, ...folderAt('shared') })
      expect(one.dependency('common')).toBe(shared)

      // the project at the folder is replaced, also when it gets another name
      const renamed = await projectsManager.registerProject({ config: { name: 'renamed' }, ...folderAt('shared') })
      expect(renamed).not.toBe(shared)
      expect(one.dependency('common')).toBe(renamed)

      // the entry is removed from the config
      const changed = await projectsManager.registerProject({ config: { name: 'one' }, ...folderAt('one') })
      expect(changed.dependency('common')).toBeUndefined()
      expect(changed.dependency('renamed')).toBe(renamed)
    })

    it('ignores a dependency on the project itself and reports it', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, addDocument, validateAll } = t
      const records = captureLogRecords()

      const one = await projectsManager.registerProject({
        config: { name: 'one', dependencies: { me: '.', again: '../one/', other: '../two' } },
        ...folderAt('one'),
      })
      // projects may depend on each other
      const two = await projectsManager.registerProject({
        config: { name: 'two', dependencies: { back: '../one' } },
        ...folderAt('two'),
      })

      expect(one.dependency('other')).toBe(two)
      expect(two.dependency('back')).toBe(one)
      expect(one.dependency('me')).toBeUndefined()
      expect(one.dependency('again')).toBeUndefined()
      expect(
        records.filter(r => r.level === 'error').map(r => r.properties),
      ).toEqual([
        { projectId: 'one', name: 'me' },
        { projectId: 'one', name: 'again' },
      ])

      // the ignored name is as good as not written
      const doc = await addDocument('one/model.c4', `import { c1 } from 'me'`)
      await validateAll()
      expect(doc.diagnostics?.map(d => d.message)).toContain('Imported project not found')
    })

    it('exports its root elements', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, addDocument, validateAll } = t

      await projectsManager.registerProject({ config: { name: 'shared' }, ...folderAt('shared') })
      const one = await projectsManager.registerProject({
        config: { name: 'one', dependencies: { common: '../shared' } },
        ...folderAt('one'),
      })
      await addDocument(
        'shared/model.c4',
        'specification { element component } model { component api { component handler } component db }',
      )
      await validateAll()

      expect(one.dependency('common')?.exports.map(el => el.name).toArray()).toEqual(['api', 'db'])
      expect(one.exports.toArray()).toEqual([])
    })
  })

  describe('project name of an import', () => {
    const spec = `
      specification {
        element component
      }
    `
    const messages = (doc: LikeC4LangiumDocument) =>
      doc.diagnostics?.map(d => typeof d.message === 'string' ? d.message : d.message.value) ?? []

    it('is linked by the name from dependencies', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, addDocument, validateAll } = t

      await projectsManager.registerProject({ config: { name: 'shared' }, ...folderAt('libs/shared') })
      await projectsManager.registerProject({
        config: { name: 'one', dependencies: { common: '../libs/shared' } },
        ...folderAt('one'),
      })
      await addDocument('libs/shared/model.c4', `${spec} model { component api }`)
      const doc = await addDocument(
        'one/model.c4',
        `import { api } from 'common'
         ${spec}
         model {
           component web {
             -> api
           }
         }`,
      )
      const { errors } = await validateAll()
      expect(errors).toEqual([])

      const [imports] = doc.parseResult.value.imports
      expect(imports?.project.ref?.$type).toBe('ProjectDependency')
      expect(imports?.imports.imported.ref?.name).toBe('api')
    })

    it('brings the elements into the model under the name from dependencies', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services, addDocument, buildModel, validateAll } = t

      await projectsManager.registerProject({ config: { name: 'shared' }, ...folderAt('libs/shared') })
      await projectsManager.registerProject({
        config: { name: 'one', dependencies: { common: '../libs/shared' } },
        ...folderAt('one'),
      })
      const source = await addDocument(
        'libs/shared/model.c4',
        `${spec} model { component api 'API' { component handler } }`,
      )
      await addDocument(
        'one/model.c4',
        `import { api } from 'common'
         ${spec}
         model {
           component web
           web -> api
           web -> api.handler
         }`,
      )
      const { errors } = await validateAll()
      expect(errors).toEqual([])

      const model = await buildModel('one')
      // the project is known to the model by the name it has in this project
      expect(Object.keys(model.imports)).toEqual(['common'])
      expect(model.imports['common' as ProjectId]?.map(el => el.id)).toEqual(['api', 'api.handler'])
      expect(Object.values(model.relations).map(r => [r.source.model, r.target])).toEqual([
        ['web', { project: 'common', model: 'api' }],
        ['web', { project: 'common', model: 'api.handler' }],
      ])

      // the model follows the documents of the project behind the name
      const text = `${spec} model { component api 'Public API' { component handler } }`
      services.shared.workspace.TextDocuments?.set(TextDocument.create(source.uri.toString(), 'likec4', 2, text))
      await services.shared.workspace.DocumentBuilder.update([source.uri], [])
      const updated = await buildModel('one')
      expect(updated.imports['common' as ProjectId]?.map(el => el.title)).toEqual(['Public API', 'handler'])
    })

    it('prefers the name from dependencies to a project with this name', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, addDocument, validateAll } = t

      await projectsManager.registerProject({ config: { name: 'shared' }, ...folderAt('shared') })
      await projectsManager.registerProject({ config: { name: 'next' }, ...folderAt('next') })
      await projectsManager.registerProject({
        config: { name: 'one', dependencies: { shared: '../next' } },
        ...folderAt('one'),
      })
      await addDocument('shared/model.c4', `${spec} model { component old }`)
      await addDocument('next/model.c4', `${spec} model { component fresh }`)
      const fresh = await addDocument('one/fresh.c4', `import { fresh } from 'shared'`)
      const old = await addDocument('one/old.c4', `import { old } from 'shared'`)
      await validateAll()

      expect(messages(fresh)).toEqual([])
      expect(messages(old)).toEqual([`Could not resolve reference to Element named 'old'.`])
    })

    it('is linked when the dependency is added to the config of a registered project', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services, addDocument, validateAll } = t
      const addOpenDocument = async (path: string, text: string) => {
        const doc = await addDocument(path, text)
        services.shared.workspace.TextDocuments?.set(TextDocument.create(doc.uri.toString(), 'likec4', 1, text))
        return doc
      }

      await projectsManager.registerProject({ config: { name: 'shared' }, ...folderAt('shared') })
      await projectsManager.registerProject({ config: { name: 'one' }, ...folderAt('one') })
      await addOpenDocument('shared/model.c4', `${spec} model { component api }`)
      const doc = await addOpenDocument('one/model.c4', `import { api } from 'common'`)
      await validateAll()
      expect(messages(doc)).toContain('Imported project not found')

      // the config is edited while the project is there
      await projectsManager.registerProject({
        config: { name: 'one', dependencies: { common: '../shared' } },
        ...folderAt('one'),
      })
      expect(messages(doc)).toEqual([])
      expect(projectsManager.getProject('one' as ProjectId).dependency('common')?.id).toBe('shared')

      // and the entry is removed again
      await projectsManager.registerProject({ config: { name: 'one' }, ...folderAt('one') })
      expect(messages(doc)).toContain('Imported project not found')
    })

    it('is linked again when the project appears and goes, without a change of the document', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services, addDocument, validateAll } = t
      // registering a project rebuilds its documents: the text is read again, and the test services have no file system
      const addOpenDocument = async (path: string, text: string) => {
        const doc = await addDocument(path, text)
        services.shared.workspace.TextDocuments?.set(TextDocument.create(doc.uri.toString(), 'likec4', 1, text))
        return doc
      }

      await projectsManager.registerProject({ config: { name: 'one' }, ...folderAt('one') })
      const doc = await addDocument('one/model.c4', `import { api } from 'shared'`)
      await addOpenDocument('libs/shared/model.c4', `${spec} model { component api }`)
      await validateAll()
      expect(messages(doc)).toEqual([
        'Imported project not found',
        `Could not resolve reference to Element named 'api'.`,
      ])
      const rebuilt = vi.fn<(uri: string) => void>()
      services.shared.workspace.DocumentBuilder.onDocumentPhase(DocumentState.Parsed, built => rebuilt(built.uri.path))

      // the project the document names is registered
      await projectsManager.registerProject({ config: { name: 'shared' }, ...folderAt('libs/shared') })
      expect(messages(doc)).toEqual([])
      // the document is linked again, not parsed: only the documents of the registered project are
      expect(rebuilt).toHaveBeenCalledWith('/test/workspace/src/libs/shared/model.c4')
      expect(rebuilt).not.toHaveBeenCalledWith('/test/workspace/src/one/model.c4')

      // and gets another name
      await projectsManager.registerProject({ config: { name: 'renamed' }, ...folderAt('libs/shared') })
      expect(messages(doc)).toEqual([
        'Imported project not found',
        `Could not resolve reference to Element named 'api'.`,
      ])
    })
  })

  describe('project of a document', () => {
    it('follows the projects without a rebuild', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services } = t
      // not added to the workspace, so nothing rebuilds or reads it again
      const doc = services.shared.workspace.LangiumDocumentFactory.fromString(
        'model { }',
        URI.parse('file:///test/workspace/src/parent/child/model.c4'),
      )
      expect(doc.likec4ProjectId).toBe('default')

      await projectsManager.registerProject({ config: { name: 'parent' }, ...folderAt('parent') })
      expect(doc.likec4ProjectId).toBe('parent')

      await projectsManager.registerProject({ config: { name: 'child' }, ...folderAt('parent/child') })
      expect(doc.likec4ProjectId).toBe('child')

      // the project got another id
      await projectsManager.registerProject({ config: { name: 'renamed' }, ...folderAt('parent/child') })
      expect(doc.likec4ProjectId).toBe('renamed')
    })

    it('is not assigned', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const doc = await t.addDocument('model.c4', 'model { }')

      expect(() => Object.assign(doc, { likec4ProjectId: 'other' })).toThrow(TypeError)
      expect(doc.likec4ProjectId).toBe('default')
    })

    it('keeps the documents of a replaced project apart', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager, services, addDocument } = t
      const documents = services.shared.workspace.LangiumDocuments

      const before = await projectsManager.registerProject({ config: { name: 'parent' }, ...folderAt('parent') })
      await addDocument('parent/model.c4', 'model { }')
      await addDocument('parent/child/model.c4', 'model { }')
      expect(before.documents).toHaveLength(2)

      await projectsManager.registerProject({ config: { name: 'child' }, ...folderAt('parent/child') })

      const parent = projectsManager.getProject(before.id)
      expect(parent).not.toBe(before)
      expect(parent.documents.map(d => d.uri.path)).toEqual(['/test/workspace/src/parent/model.c4'])
      expect(documents.projectDocuments(before.id)).toBe(parent.documents)
      // the replaced project still answers for the projects as they were
      expect(before.documents).toHaveLength(2)
    })
  })

  it('should correctly return project for documents', async ({ expect }) => {
    await using t = await createMultiProjectTestServices({})
    const { projectsManager: pm } = t

    const projects = [
      'project1',
      'project1/sub1',
      'qwe',
      'qwe-qwe', // https://github.com/likec4/likec4/issues/2099
    ]
    for (const project of projects) {
      await pm.registerProject({
        config: { name: project },
        folderUri: URI.parse(`file:///test/${project}`),
      })
    }

    expect(pm.ownerProjectId('file:///test/outside/doc.likec4')).toEqual('default')
    expect(pm.ownerProjectId('file:///test/project1/doc.likec4')).toEqual('project1')
    expect(pm.ownerProjectId('file:///test/project1/sub1/doc.likec4')).toEqual('project1/sub1')
    expect(pm.ownerProjectId('file:///test/project1/sub1/f1/doc.likec4')).toEqual('project1/sub1')
    expect(pm.ownerProjectId('file:///test/project1/sub1-doc.likec4')).toEqual('project1')
    expect(pm.ownerProjectId('file:///test/qwe/doc.likec4')).toEqual('qwe')
    expect(pm.ownerProjectId('file:///test/qwe-qwe/doc.likec4')).toEqual('qwe-qwe')
  })

  describe('onProjectsUpdate', () => {
    it('should register and dispose update listeners', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      const listener1 = vi.fn()
      const listener2 = vi.fn()

      const disposable1 = projectsManager.onProjectsUpdate(listener1)
      projectsManager.onProjectsUpdate(listener2)

      await projectsManager.registerProject({
        config: {
          name: 'project1',
          include: { paths: ['../projectA/excluded'] },
        },
        ...folderAt('project1'),
      })

      expect(listener1).toHaveBeenCalledTimes(1)
      expect(listener2).toHaveBeenCalledTimes(1)

      disposable1.dispose()
      // Registering a new project at the same location should trigger update listeners
      await projectsManager.registerProject({
        config: {
          name: 'project2',
        },
        ...folderAt('project2'),
      })

      expect(listener1).toHaveBeenCalledTimes(1)
      expect(listener2).toHaveBeenCalledTimes(2)
    })

    it('should continue notifying other listeners when one throws', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      const errorListener = vi.fn(() => {
        throw new Error('boom')
      })
      const normalListener = vi.fn()

      projectsManager.onProjectsUpdate(errorListener)
      projectsManager.onProjectsUpdate(normalListener)
      await projectsManager.registerProject({
        config: {
          name: 'project1',
        },
        folderUri: URI.parse('file:///test/workspace/src/project1'),
      })

      expect(errorListener).toHaveBeenCalledTimes(1)
      expect(normalListener).toHaveBeenCalledTimes(1)
    })

    it('should notify listeners on reloadProjects and rebuidProject', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      const listener = vi.fn()
      projectsManager.onProjectsUpdate(listener)

      const project1 = await projectsManager.registerProject({
        config: { name: 'project1' },
        folderUri: URI.parse('file:///test/workspace/src/project1'),
      })
      const project2 = await projectsManager.registerProject({
        config: { name: 'project2' },
        folderUri: URI.parse('file:///test/workspace/src/project2'),
      })

      expect(listener).toHaveBeenCalledTimes(2)

      // reloadProjects should notify listeners once
      await projectsManager.reloadProjects().catch(() => {})
      expect(listener).toHaveBeenCalledTimes(3)
    })
  })

  describe('#defaultProjectId', () => {
    it('should return "default" when there are no projects', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t
      expect(projectsManager.defaultProjectId).toBe('default')
      expect(projectsManager.all).toEqual(['default'])
    })

    it('should return the only project id when exactly one project exists', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      await projectsManager.registerProject({
        config: { name: 'p1' },
        folderUri: URI.parse('file:///test/workspace/src/p1'),
      })

      expect(projectsManager.defaultProjectId).toBe('p1')
      expect(projectsManager.all).toEqual(['p1', 'default'])
    })

    it('should be undefined when multiple projects exist and no explicit default is set', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      await projectsManager.registerProject({
        config: { name: 'p1' },
        folderUri: URI.parse('file:///test/workspace/src/p1'),
      })
      await projectsManager.registerProject({
        config: { name: 'p2' },
        folderUri: URI.parse('file:///test/workspace/src/p2'),
      })

      expect(projectsManager.defaultProjectId).toBeUndefined()
      // "all" should include both projects and the global default
      expect(projectsManager.all).toEqual(['p1', 'p2', 'default'])
    })

    it('keeps documents outside of every project in the default project', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t
      const orphan = 'file:///test/workspace/orphan.c4'

      await projectsManager.registerProject({
        config: { name: 'solo' },
        folderUri: URI.parse('file:///test/workspace/src/solo'),
      })

      // The only project is used when no project is specified, but it does not take the documents outside of it
      expect(projectsManager.defaultProjectId).toBe('solo')
      expect(projectsManager.all).toEqual(['solo', 'default'])
      expect(projectsManager.ownerProjectId(orphan)).toBe('default')
      expect(projectsManager.isIncluded('solo' as ProjectId, orphan)).toBe(false)
      expect(projectsManager.isIncluded('default' as ProjectId, orphan)).toBe(true)
    })
  })

  describe.runIf(process.platform === 'win32')('On Windows', () => {
    it('should handle folder URIs', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager } = t

      const folderUri1 = 'c:\\my\\files'
      const folderUri2 = 'c:\\my\\files-ext'

      await projectsManager.registerProject({
        config: { name: 'test1' },
        folderUri: folderUri1,
      })
      await projectsManager.registerProject({
        config: { name: 'test2' },
        folderUri: folderUri2,
      })

      expect.soft(projectsManager.all).to.include.members(['test1', 'test2'])
      expect.soft(projectsManager.getProject('test1' as ProjectId).folderUri.toString()).toBe(
        'file:///c%3A/my/files/',
      )
      expect.soft(projectsManager.getProject('test2' as ProjectId).folderUri.toString()).toBe(
        'file:///c%3A/my/files-ext/',
      )
    })

    it.runIf(isWin)(
      'should exclude same-directory files from project config on real Windows paths',
      async ({ expect }) => {
        await using t = await createMultiProjectTestServices({})
        const { projectsManager, services, validateAll, buildModel } = t

        const projectRoot = 'c:\\likec4-repro\\architecture'
        const modelDocUri = URI.file(`${projectRoot}\\model.c4`)
        const excludedDocUri = URI.file(`${projectRoot}\\test.c4`)

        const project = await projectsManager.registerProject({
          config: {
            name: 'architecture-repository',
            title: 'Repozytorium architektury',
            exclude: ['test.c4'],
            implicitViews: false,
            landingPage: {
              redirect: true,
            },
          },
          folderUri: projectRoot,
        })

        const modelDoc = services.shared.workspace.LangiumDocumentFactory.fromString(
          `
        specification {
          element component
        }

        model {
          component app
        }

        views {
          view included {
            title 'Included'
            include *
          }
        }
        `,
          modelDocUri,
        )
        const excludedDoc = services.shared.workspace.LangiumDocumentFactory.fromString(
          `
        views {
          view test {
            title '!TEST!'
            include *
          }
        }
        `,
          excludedDocUri,
        )

        services.shared.workspace.LangiumDocuments.addDocument(modelDoc)
        services.shared.workspace.LangiumDocuments.addDocument(excludedDoc)

        expect(projectsManager.ownerProjectId(modelDoc)).toBe(project.id)
        expect(projectsManager.ownerProjectId(excludedDoc)).toBe(project.id)
        expect(projectsManager.isExcluded(project.id, excludedDoc)).toBe(true)
        expect(projectsManager.isExcluded(excludedDoc)).toBe(true)
        expect(projectsManager.isIncluded(project.id, excludedDoc)).toBe(false)

        const projectDocs = services.shared.workspace.LangiumDocuments.projectDocuments(project.id)
          .map(doc => doc.uri.toString())

        expect(projectDocs).toContain(modelDocUri.toString())
        expect(projectDocs).not.toContain(excludedDocUri.toString())

        const { errors } = await validateAll()
        expect(errors).toEqual([])

        const model = await buildModel(project.id)
        const viewTitles = Object.values(model.views).map(view => view.title)

        expect(viewTitles).toContain('Included')
        expect(viewTitles).not.toContain('!TEST!')
        expect(model.views).not.toHaveProperty('test')
      },
    )

    it.todo('should exclude node_modules', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager: pm } = t

      await pm.registerProject({
        config: {
          name: 'test1',
          exclude: ['node_modules'],
        },
        folderUri: 'c:\\my\\files',
      })
      expect(pm.isExcluded('c:\\my\\files\\doc.likec4')).toEqual(false)
      expect(pm.isExcluded('c:\\my\\files\\node_modules\\doc.likec4')).toEqual(true)
      expect(pm.isExcluded('c:\\my\\files\\nested\\node_modules\\doc.likec4')).toEqual(true)
    })

    it('should correctly return project for documents', async ({ expect }) => {
      await using t = await createMultiProjectTestServices({})
      const { projectsManager: pm } = t

      const projects = [
        'project1',
        'project1\\sub1',
        'qwe',
        'qwe-qwe', // https://github.com/likec4/likec4/issues/2099
      ]
      for (const project of projects) {
        await pm.registerProject({
          config: { name: project },
          folderUri: `c:\\my\\files\\${project}`,
        })
      }

      expect(pm.ownerProjectId('file:///test/outside/doc.likec4')).toEqual('default')
      expect(pm.ownerProjectId('c:\\my\\files\\project1\\doc.likec4')).toEqual('project1')
      expect(pm.ownerProjectId('c:\\my\\files\\project1\\sub1\\doc.likec4')).toEqual('project1\\sub1')
      expect(pm.ownerProjectId('c:\\my\\files\\project1\\sub1\\f1\\doc.likec4')).toEqual('project1\\sub1')
      expect(pm.ownerProjectId('c:\\my\\files\\project1\\sub1-doc.likec4')).toEqual('project1')
      expect(pm.ownerProjectId('c:\\my\\files\\qwe\\doc.likec4')).toEqual('qwe')
      expect(pm.ownerProjectId('c:\\my\\files\\qwe-qwe\\doc.likec4')).toEqual('qwe-qwe')
    })
  })
})

describe('ProjectFolder', () => {
  it.each([
    ['file:///test/project1', 'file:///test/project1/'],
    ['/test/project1', 'file:///test/project1/'],
    ['file:///test/project1/', 'file:///test/project1/'],
    ['/test/project1/', 'file:///test/project1/'],
    ['file:///test/project1/sub1', 'file:///test/project1/sub1/'],
    ['file:///test/project1/sub1/', 'file:///test/project1/sub1/'],
    [URI.parse('file:///test/project1'), 'file:///test/project1/'],
    [URI.file('/test/project1'), 'file:///test/project1/'],
  ])('convert %s -> %s', (input, expected) => {
    expect(ProjectFolder(input)).toEqual(expected)
  })
})
