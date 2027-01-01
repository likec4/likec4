import type { CancellationToken } from 'vscode-languageserver'
import type { LikeC4Services } from '../module'
import { nonexhaustive } from '@likec4/core'
import {
  type AstNode,
  type AstNodeDescription,
  type LocalSymbols,
  DefaultScopeComputation,
  MultiMap,
} from 'langium'
import { filter, forEachObj, groupBy, isNullish, isTruthy, pipe } from 'remeda'
import { type LikeC4LangiumDocument, ast, streamInlineTags } from '../ast'
import { iconRegistry, isBundledIconGroup } from '../generated/icons'
import { isProjectManifest } from '../likec4lib'
import { logWarnError } from '../logger'
import { uniqueSingles } from '../utils'

type ElementsContainer = ast.Model | ast.DiffAdd | ast.ElementBody | ast.ExtendElementBody
type DeploymentsContainer =
  | ast.ModelDeployments
  | ast.DeploymentNodeBody
  | ast.ExtendDeploymentBody
  | ast.DeployedInstanceBody

function uniqueDescriptions(descs: AstNodeDescription[]): AstNodeDescription[] {
  return uniqueSingles(descs, desc => `${desc.type}.${desc.name}`)
}

export class LikeC4ScopeComputation extends DefaultScopeComputation {
  constructor(services: LikeC4Services) {
    super(services)
  }

  override async collectExportedSymbols(
    document: LikeC4LangiumDocument,
    _cancelToken?: CancellationToken,
  ): Promise<AstNodeDescription[]> {
    const docExports: AstNodeDescription[] = []
    try {
      const {
        specifications,
        models,
        views,
        globals,
        likec4lib,
        deployments,
        diffs,
        manifests,
      } = document.parseResult.value

      // Process library
      this.exportLibrary(likec4lib, docExports, document)

      // The project and the names of its dependencies, for the project names of imports
      this.exportProjectManifests(manifests, docExports, document)

      // Process specification
      this.exportSpecification(specifications, docExports, document)

      // Tags declared inline: the first use of each tag is exported, so other
      // uses (in this and other documents of the project) can resolve to it.
      // Specification tags are handed precedence in the scope provider.
      this.exportInlineTags(document, docExports)

      // Process models and elements added by diffs
      this.exportModel([...models, ...diffs.flatMap(d => d.adds)], docExports, document)

      // Process views
      this.exportViews(views, docExports, document)

      // Process global
      this.exportGlobals(globals, docExports, document)

      this.exportDeployments(deployments, docExports, document)
    } catch (e) {
      logWarnError(e)
    }
    return docExports
  }

  private exportInlineTags(
    document: LikeC4LangiumDocument,
    docExports: AstNodeDescription[],
  ) {
    try {
      const seen = new Set<string>()
      for (const node of streamInlineTags(document.parseResult.value)) {
        const name = node.tag.$refText
        // A bare `#` is a tag being typed, not a declaration
        if (!name || name.length < 2 || seen.has(name)) {
          continue
        }
        seen.add(name)
        docExports.push(this.descriptions.createDescription(node, name, document))
      }
    } catch (e) {
      logWarnError(e)
    }
  }

  private exportViews(
    modelViews: ast.ModelViews[] | undefined,
    docExports: AstNodeDescription[],
    document: LikeC4LangiumDocument,
  ) {
    const views = modelViews?.flatMap(m => m.views)
    if (isNullish(views) || views.length === 0) {
      return
    }
    for (const viewAst of views) {
      try {
        if (isTruthy(viewAst.name)) {
          docExports.push(this.descriptions.createDescription(viewAst, viewAst.name, document))
        }
      } catch (e) {
        logWarnError(e)
      }
    }
  }

  private exportGlobals(
    globals: ast.Globals[] | undefined,
    docExports: AstNodeDescription[],
    document: LikeC4LangiumDocument,
  ) {
    if (isNullish(globals) || globals.length === 0) {
      return
    }
    for (const globalPredicateAst of globals.flatMap(g => g.predicates)) {
      try {
        const id = globalPredicateAst
        if (isTruthy(id.name)) {
          docExports.push(this.descriptions.createDescription(id, id.name, document))
        }
      } catch (e) {
        logWarnError(e)
      }
    }
    for (const globalStyleAst of globals.flatMap(g => g.styles)) {
      try {
        const id = globalStyleAst.id
        if (isTruthy(id.name)) {
          docExports.push(this.descriptions.createDescription(id, id.name, document))
        }
      } catch (e) {
        logWarnError(e)
      }
    }
  }

  private exportModel(
    models: Array<ast.Model | ast.DiffAdd> | undefined,
    docExports: AstNodeDescription[],
    document: LikeC4LangiumDocument,
  ) {
    if (isNullish(models) || models.length === 0) {
      return
    }
    for (const elAst of models.flatMap(m => m.elements)) {
      try {
        if (ast.isElement(elAst) && isTruthy(elAst.name)) {
          docExports.push(this.descriptions.createDescription(elAst, elAst.name, document))
        }
      } catch (e) {
        logWarnError(e)
      }
    }
  }

  private exportLibrary(
    likec4lib: ast.LikeC4Lib[] | undefined,
    docExports: AstNodeDescription[],
    document: LikeC4LangiumDocument,
  ) {
    if (isNullish(likec4lib)) {
      return
    }
    try {
      for (const iconAst of likec4lib.flatMap(l => l.icons)) {
        const group = iconAst.name.split(':')[0]!
        if (isBundledIconGroup(group)) {
          docExports.push(
            ...iconRegistry[group].map(icon =>
              this.descriptions.createDescription(iconAst, `${group}:${icon}`, document)
            ),
          )
        }
      }
    } catch (e) {
      logWarnError(e)
    }
  }

  private exportProjectManifests(
    manifests: ast.ProjectManifest[] | undefined,
    docExports: AstNodeDescription[],
    document: LikeC4LangiumDocument,
  ) {
    // A manifest written in a source file declares nothing
    if (isNullish(manifests) || !isProjectManifest(document.uri)) {
      return
    }
    for (const manifest of manifests) {
      docExports.push(this.descriptions.createDescription(manifest, manifest.name, document))
      for (const dependency of manifest.dependencies) {
        docExports.push(this.descriptions.createDescription(dependency, dependency.name, document))
      }
    }
  }

  private exportSpecification(
    specifications: ast.SpecificationRule[] | undefined,
    docExports: AstNodeDescription[],
    document: LikeC4LangiumDocument,
  ) {
    if (isNullish(specifications) || specifications.length === 0) {
      return
    }
    for (
      const spec of specifications.flatMap(s => [
        ...s.elements,
        ...s.relationships,
        ...s.deploymentNodes,
        ...s.tags,
        ...s.colors,
      ])
    ) {
      try {
        switch (true) {
          case ast.isSpecificationDeploymentNodeKind(spec):
          case ast.isSpecificationRelationshipKind(spec):
          case ast.isSpecificationElementKind(spec): {
            if (isTruthy(spec.kind.name)) {
              docExports.push(
                this.descriptions.createDescription(spec.kind, spec.kind.name, document),
              )
            }
            continue
          }
          case ast.isSpecificationTag(spec): {
            if (isTruthy(spec.tag.name)) {
              docExports.push(
                this.descriptions.createDescription(spec.tag, spec.tag.name, document),
                this.descriptions.createDescription(spec.tag, '#' + spec.tag.name, document),
              )
            }
            continue
          }
          case ast.isSpecificationColor(spec): {
            if (isTruthy(spec.name.name)) {
              docExports.push(
                this.descriptions.createDescription(spec.name, spec.name.name, document),
              )
            }
            continue
          }
          // Thow error if not exhaustive
          default:
            nonexhaustive(spec)
        }
      } catch (e) {
        logWarnError(e)
      }
    }
  }

  private exportDeployments(
    modelDeployments: ast.ModelDeployments[] | undefined,
    docExports: AstNodeDescription[],
    document: LikeC4LangiumDocument,
  ) {
    const nodes = modelDeployments?.flatMap(m => m.elements)
    if (isNullish(nodes) || nodes.length === 0) {
      return
    }
    for (const node of nodes) {
      try {
        if (ast.isDeploymentNode(node) && isTruthy(node.name)) {
          docExports.push(this.descriptions.createDescription(node, node.name, document))
        }
      } catch (e) {
        logWarnError(e)
      }
    }
  }

  override collectLocalSymbols(
    document: LikeC4LangiumDocument,
    _cancelToken?: CancellationToken,
  ): Promise<LocalSymbols> {
    return new Promise(resolve => {
      const root = document.parseResult.value
      const descendants = [] as AstNodeDescription[]
      const scopes = new MultiMap<AstNode, AstNodeDescription>()

      for (const model of [...root.models, ...root.diffs.flatMap(d => d.adds)]) {
        try {
          descendants.push(
            ...this.processContainer(model, scopes, document),
          )
        } catch (e) {
          logWarnError(e)
        }
      }
      for (const deployment of root.deployments) {
        try {
          descendants.push(
            ...this.processDeployments(deployment, scopes, document),
          )
        } catch (e) {
          logWarnError(e)
        }
      }

      for (const imports of root.imports.flatMap(i => i.imports)) {
        try {
          let imported = imports as ast.Imported | undefined
          while (imported) {
            descendants.push(
              this.descriptions.createDescription(imported, this.nameProvider.getName(imported)),
            )
            imported = imported.prev
          }
        } catch (e) {
          logWarnError(e)
        }
      }

      uniqueDescriptions(descendants).forEach(desc => {
        scopes.add(root, desc)
      })

      resolve(scopes)
    })
  }

  protected processContainer(
    container: ElementsContainer,
    scopes: MultiMap<AstNode, AstNodeDescription>,
    document: LikeC4LangiumDocument,
  ): AstNodeDescription[] {
    const localScope = new MultiMap<string, AstNodeDescription>()
    const descedants = [] as AstNodeDescription[]

    for (const el of container.elements) {
      if (ast.isRelation(el)) {
        continue
      }

      let subcontainer
      if (ast.isElement(el)) {
        if (isTruthy(el.name)) {
          localScope.add(el.name, this.descriptions.createDescription(el, el.name, document))
        }
        subcontainer = el.body
        if (subcontainer) {
          scopes.add(subcontainer, this.descriptions.createDescription(el, 'this', document))
          scopes.add(subcontainer, this.descriptions.createDescription(el, 'it', document))
        }
      } else if (ast.isExtendElement(el)) {
        subcontainer = el.body
      }

      if (subcontainer && subcontainer.elements.length > 0) {
        try {
          descedants.push(
            ...this.processContainer(subcontainer, scopes, document),
          )
        } catch (e) {
          logWarnError(e)
        }
      }
    }

    if (descedants.length) {
      pipe(
        descedants,
        filter(desc => !localScope.has(desc.name)),
        groupBy(desc => desc.name),
        forEachObj((descs, name) => {
          if (descs.length === 1) {
            localScope.add(name, descs[0])
          }
        }),
      )
    }
    const local = [...localScope.values()]
    scopes.addAll(container, local)
    return local
  }

  protected processDeployments(
    container: DeploymentsContainer,
    scopes: MultiMap<AstNode, AstNodeDescription>,
    document: LikeC4LangiumDocument,
  ): AstNodeDescription[] {
    const localScope = new MultiMap<string, AstNodeDescription>()
    const descedants = [] as AstNodeDescription[]

    for (const el of container.elements) {
      if (ast.isDeploymentRelation(el)) {
        continue
      }

      let subcontainer = el.body
      if (!ast.isExtendDeployment(el)) {
        let name = this.nameProvider.getName(el)
        if (isTruthy(name)) {
          const desc = this.descriptions.createDescription(el, name, document)
          localScope.add(name, desc)
        }
        if (subcontainer) {
          scopes.add(subcontainer, this.descriptions.createDescription(el, 'this', document))
          scopes.add(subcontainer, this.descriptions.createDescription(el, 'it', document))
        }
      }

      if (subcontainer && subcontainer.elements.length > 0) {
        try {
          descedants.push(
            ...this.processDeployments(subcontainer, scopes, document),
          )
        } catch (e) {
          logWarnError(e)
        }
      }
    }
    if (descedants.length) {
      pipe(
        descedants,
        filter(desc => !localScope.has(desc.name)),
        groupBy(desc => desc.name),
        forEachObj((descs, name) => {
          if (descs.length === 1) {
            localScope.add(name, descs[0])
          }
        }),
      )
    }
    const local = [...localScope.values()]
    scopes.addAll(container, local)
    return local
  }
}
