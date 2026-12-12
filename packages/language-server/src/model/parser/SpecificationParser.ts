import * as c4 from '@likec4/core'
import { exact } from '@likec4/core'
import { nonNullable } from '@likec4/core/utils'
import { AstUtils } from 'langium'
import { filter, isTruthy, mapToObj, pipe } from 'remeda'
import {
  type WithDescriptionFile,
  ast,
  parseMarkdownAsString,
  tagNameOfTagRef,
  toColor,
  toRelationshipStyle,
} from '../../ast'
import { type Base, removeIndent } from './Base'

export function SpecificationParser<TBase extends Base>(B: TBase) {
  return class SpecificationParser extends B {
    parseSpecification() {
      const {
        parseResult: {
          value: {
            specifications,
          },
        },
        c4Specification,
      } = this.doc
      const isValid = this.isValid

      for (const elementSpec of specifications.flatMap(s => s.elements.filter(isValid))) {
        try {
          Object.assign(c4Specification.elements, this.parseElementSpecificationNode(elementSpec))
        } catch (e) {
          this.logError(e, elementSpec, 'specification')
        }
      }

      for (const deploymentNodeSpec of specifications.flatMap(s => s.deploymentNodes.filter(isValid))) {
        try {
          Object.assign(c4Specification.deployments, this.parseElementSpecificationNode(deploymentNodeSpec))
        } catch (e) {
          this.logError(e, deploymentNodeSpec, 'specification')
        }
      }

      const relations_specs = specifications.flatMap(s => s.relationships.filter(this.isValid))
      for (const relSpec of relations_specs) {
        const { kind, props } = relSpec
        try {
          const kindName = kind.name as c4.RelationshipKind
          if (!isTruthy(kindName)) {
            continue
          }
          if (kindName in c4Specification.relationships) {
            this.logError(`Relationship kind "${kindName}" is already defined`, kind, 'specification')
            continue
          }
          const tags = this.parseTags(relSpec)
          const links = this.parseLinks(relSpec)
          const bodyProps = pipe(
            props.filter(ast.isSpecificationRelationshipStringProperty) ?? [],
            filter(p => this.isValid(p)),
            mapToObj(p => [p.key, p.value as ast.MarkdownOrString | undefined]),
          )
          // `summary` is not supported on relationship kinds (model relations have no summary)
          // the reference to a file is recorded on the document, not part of the specification
          const { summary: _summary, ...baseProps } = this.parseBaseProps(bodyProps)
          const notation = removeIndent(parseMarkdownAsString(bodyProps.notation))
          const multipleProps = props.filter(ast.isMultipleProperty)
          if (multipleProps.length > 1) {
            this.logError(
              `Duplicate 'multiple' property for relationship "${kindName}", using the first one`,
              kind,
              'specification',
            )
          }
          const multipleProp = multipleProps[0]
          c4Specification.relationships[kindName] = exact({
            ...baseProps,
            notation,
            ...this.parseDescriptionFile(relSpec),
            tags: tags ?? undefined,
            ...(links && c4.isNonEmptyArray(links) && { links }),
            ...toRelationshipStyle(props.filter(ast.isRelationshipStyleProperty), this.isValid),
            ...(multipleProp && { multiple: multipleProp.value }),
          })
        } catch (e) {
          this.logError(e, kind, 'specification')
        }
      }

      const tags_specs = specifications.flatMap(s => s.tags.filter(this.isValid))
      for (const tagSpec of tags_specs) {
        try {
          const tag = tagSpec.tag.name as c4.Tag
          const astPath = this.getAstNodePath(tagSpec.tag)
          const color = toColor(tagSpec) ?? (tagSpec.color && this.parseColorLiteral(tagSpec.color))
          if (Object.hasOwn(c4Specification.tags, tag)) {
            this.logError(`Tag ${tag} is already defined, skipping duplicate`, tagSpec, 'specification')
            continue
          }
          if (isTruthy(tag)) {
            c4Specification.tags[tag] = {
              astPath,
              ...(color ? { color } : {}),
            }
          }
        } catch (e) {
          this.logError(e, tagSpec, 'specification')
        }
      }

      // Tags used without a specification declaration are declared by their first use:
      // register them in the specification, as if declared with `tag <name>` there.
      for (const node of AstUtils.streamAllContents(this.doc.parseResult.value)) {
        if (!ast.isTagRef(node)) {
          continue
        }
        try {
          const tag = tagNameOfTagRef(node)
          if (!tag || Object.hasOwn(c4Specification.tags, tag)) {
            continue
          }
          c4Specification.tags[tag] = {
            astPath: this.getAstNodePath(node),
          }
        } catch (e) {
          this.logError(e, node, 'specification')
        }
      }

      const colors_specs = specifications.flatMap(s => s.colors.filter(isValid))
      for (const { name, color } of colors_specs) {
        try {
          const colorName = name.name as c4.CustomColor
          if (colorName in c4Specification.colors) {
            this.logError(`Custom color "${colorName}" is already defined`, name, 'specification')
            continue
          }
          c4Specification.colors[colorName] = {
            color: nonNullable(this.parseColorLiteral(color), `Color "${colorName}" is not valid`),
          }
        } catch (e) {
          this.logError(e, color, 'specification')
        }
      }
    }

    parseElementSpecificationNode(
      specAst: ast.SpecificationElementKind,
    ): { [key: c4.ElementKind]: c4.ElementSpecification & WithDescriptionFile }
    parseElementSpecificationNode(
      specAst: ast.SpecificationDeploymentNodeKind,
    ): { [key: c4.DeploymentKind]: c4.ElementSpecification & WithDescriptionFile }
    parseElementSpecificationNode(specAst: ast.SpecificationDeploymentNodeKind | ast.SpecificationElementKind) {
      const kind = specAst.kind
      // Deployment node kinds take a subset of these properties
      const props: ast.SpecificationElementKind['props'] = specAst.props
      const kindName = kind.name
      if (!isTruthy(kindName)) {
        throw new Error('DeploymentNodeKind name is not resolved')
      }
      const tags = this.parseTags(specAst)
      const style = this.parseElementStyle(props.find(ast.isElementStyleProperty))
      const links = this.parseLinks(specAst)
      const metadata = this.getMetadata(props.find(ast.isMetadataProperty))
      const bodyProps = pipe(
        props.filter(ast.isSpecificationElementStringProperty) ?? [],
        filter(p => this.isValid(p)),
        mapToObj(p => [p.key, p.value]),
      )

      // the reference to a file is recorded on the document, not part of the specification
      const baseProps = this.parseBaseProps(bodyProps)
      const notation = removeIndent(parseMarkdownAsString(bodyProps.notation))

      return {
        [kindName]: exact({
          ...baseProps,
          notation,
          ...this.parseDescriptionFile(specAst),
          tags: tags ?? undefined,
          ...(links && c4.isNonEmptyArray(links) && { links }),
          ...(metadata && { metadata }),
          style,
        }) satisfies c4.ElementSpecification & WithDescriptionFile,
      }
    }
  }
}
