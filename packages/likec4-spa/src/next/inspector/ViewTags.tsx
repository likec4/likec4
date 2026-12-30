import type { LikeC4ViewModel } from '@likec4/core/model'
import type { scalar } from '@likec4/core/types'
import { useDiagram } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { styled, VStack } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { likec4tag } from '@likec4/styles/recipes'
import { TagsInput } from '@mantine/core'
import { IconX } from '@tabler/icons-react'
import { useState } from 'react'
import { ApplyRevert } from './ApplyRevert'

/**
 * The tags of a view, while the diagram is edited: those of the specification are added and removed,
 * and written to the source of the view at once, with "Apply" (each write lays the view out again).
 * As in the details window of the diagram.
 */
export function ViewTags({ view }: { view: LikeC4ViewModel }) {
  const tags: ReadonlyArray<string> = view.tags
  // starts over with the tags of the source: after they are applied, or changed in the source, or of another view
  return <TagsEditor key={[view.id, ...tags].join(' ')} tags={tags} all={view.$model.tagsFromSpecification} />
}

function TagsEditor({ tags, all }: {
  tags: ReadonlyArray<string>
  /** The tags of the specification: others are not valid in the source */
  all: ReadonlyArray<string>
}) {
  const diagram = useDiagram()
  const [value, setValue] = useState<string[]>(() => [...tags])
  // until the view comes back with them
  const [applying, setApplying] = useState(false)
  const hasChanges = value.length !== tags.length || value.some(tag => !tags.includes(tag))

  const change = (next: string[]) => {
    setApplying(false)
    setValue(next)
  }
  const apply = () => {
    setApplying(true)
    diagram.triggerChange({
      op: 'change-property',
      tags: value as scalar.Tag[],
    })
  }

  return (
    <VStack alignItems="stretch" gap="2">
      <TagsInput
        aria-label="Tags"
        variant="unstyled"
        size="xs"
        acceptValueOnBlur={false}
        data={all}
        value={value}
        // a tag the source has stays, also when the specification does not
        onChange={next => change(next.filter(tag => all.includes(tag) || tags.includes(tag)))}
        placeholder={all.some(tag => !value.includes(tag)) ? 'Add tag…' : ''}
        classNames={{ input: fieldClass }}
        renderPill={({ value: tag, onRemove }) => (
          // not a stack: its gap would win over the one of the recipe
          <div data-likec4-tag={tag} className={likec4tag()}>
            <span>#</span>
            <span>{tag}</span>
            {/* the keyboard removes the last one with Backspace, from the field */}
            <RemoveButton tabIndex={-1} aria-label={`Remove tag ${tag}`} onClick={onRemove}>
              <IconX size={10} stroke={2.5} aria-hidden="true" />
            </RemoveButton>
          </div>
        )}
      />
      {hasChanges && <ApplyRevert applying={applying} onApply={apply} onRevert={() => change([...tags])} />}
    </VStack>
  )
}

/** As the filter of the left dock */
const fieldClass = css({
  paddingInline: '1.5',
  paddingBlock: '1',
  borderRadius: 'sm',
  backgroundColor: 'surface.field',
  _hover: { backgroundColor: 'surface.field.hover' },
  _focusWithin: {
    outlineWidth: 'strong',
    outlineStyle: 'solid',
    outlineColor: 'border.focus',
    outlineOffset: '[-1px]',
  },
})

const RemoveButton = styled('button', {
  base: unstyledButton.raw({
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    marginInlineStart: '0.5',
    marginInlineEnd: '-0.5',
    color: 'likec4.tag.text',
    opacity: '[0.65]',
    cursor: 'pointer',
    _hover: { opacity: '[1]' },
  }),
}, {
  defaultProps: { type: 'button' },
})
