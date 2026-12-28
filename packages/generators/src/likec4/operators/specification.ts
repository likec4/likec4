import { DefaultTagColors, isDefaultTagColor, isThemeColor } from '@likec4/core/styles'
import { compareNatural } from '@likec4/core/utils'
import { entries, isTruthy, keys, mapValues, sort, values } from 'remeda'
import * as z from 'zod/v4'
import * as schemas from '../schemas/specification'
import {
  body,
  foreachNewLine,
  lines,
  noop,
  print,
  printProperty,
  property,
  select,
  spaceBetween,
  zodOp,
} from './base'
import {
  colorProperty,
  descriptionProperty,
  linksProperty,
  metadataProperty,
  notationProperty,
  styleProperties,
  summaryProperty,
  tagsProperty,
  technologyProperty,
  titleProperty,
} from './properties'

export const tagSpecification = zodOp(z.tuple([z.string(), schemas.tagSpec]))(
  spaceBetween(
    print('tag'),
    printProperty('0'),
    property(
      '1',
      property(
        'color',
        body(
          spaceBetween(
            print('color'),
            print(),
          ),
        ),
      ),
    ),
  ),
)

export const elementKind = (keyword: 'element' | 'deploymentNode') =>
  zodOp(z.tuple([z.string(), schemas.element]))(
    spaceBetween(
      print(keyword),
      printProperty('0'),
      property(
        '1',
        body(
          tagsProperty(),
          titleProperty(),
          summaryProperty(),
          descriptionProperty(),
          technologyProperty(),
          notationProperty(),
          linksProperty(),
          // The grammar has no metadata on deployment node kinds
          keyword === 'element' ? metadataProperty() : noop(),
          property(
            'style',
            body('style')(
              styleProperties(),
            ),
          ),
        ),
      ),
    ),
  )

export const relationshipKind = zodOp(z.tuple([z.string(), schemas.relationship]))(
  spaceBetween(
    print('relationship'),
    printProperty('0'),
    property(
      '1',
      body(
        tagsProperty(),
        titleProperty(),
        descriptionProperty(),
        technologyProperty(),
        notationProperty(),
        linksProperty(),
        colorProperty(),
        property('line'),
        property('head'),
        property('tail'),
        property('multiple'),
      ),
    ),
  ),
)

type SpecificationData = z.output<typeof schemas.schema>
type TagSpecs = Record<string, z.output<typeof schemas.tagSpec>>

/**
 * Drops the colors LikeC4 assigned to tags without a color, as DSL has no names for most of them.
 * They are assigned in the order of tag names, so the printed tags get the same ones again.
 */
function omitAssignedColors(tags: TagSpecs, customColors: SpecificationData['customColors'] = {}): TagSpecs {
  const isAssigned = values(tags).every(spec => isTruthy(spec.color))
  if (!isAssigned) {
    return tags
  }
  const isKnownInDsl = (color: string): boolean =>
    isThemeColor(color) || color in customColors || !isDefaultTagColor(color)

  const uncolored = new Set<string>()
  for (const tag of sort(keys(tags), compareNatural)) {
    const color = tags[tag]?.color
    const nextAssigned = DefaultTagColors[uncolored.size % DefaultTagColors.length]
    if (color && (color === nextAssigned || !isKnownInDsl(color))) {
      uncolored.add(tag)
    }
  }
  return mapValues(tags, (spec, tag) => uncolored.has(tag) ? {} : spec)
}

export const specification = zodOp(schemas.schema)(
  body('specification')(
    lines(2)(
      select(
        c => c.elements && entries(c.elements),
        foreachNewLine(
          elementKind('element')(),
        ),
      ),
      select(
        c => c.deployments && entries(c.deployments),
        foreachNewLine(
          elementKind('deploymentNode')(),
        ),
      ),
      select(
        c => c.relationships && entries(c.relationships),
        foreachNewLine(
          relationshipKind(),
        ),
      ),
      select(
        c => c.tags && entries(omitAssignedColors(c.tags, c.customColors)),
        foreachNewLine(
          tagSpecification(),
        ),
      ),
    ),
  ),
)
