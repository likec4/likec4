import type { LikeC4ViewModel } from '@likec4/core/model'
import { useDiagram } from '@likec4/diagram'
import { css } from '@likec4/styles/css'
import { styled, VStack } from '@likec4/styles/jsx'
import { Textarea } from '@mantine/core'
import { useState } from 'react'
import { ApplyRevert } from './ApplyRevert'

/**
 * The title of a view, in the head of its inspector. While the diagram is edited it is a field:
 * Enter writes it to the source of the view, Escape brings back the one of the source.
 */
export function ViewTitle({ view, editable }: { view: LikeC4ViewModel; editable: boolean }) {
  const title = view.titleOrUntitled
  return (
    <styled.h1 margin="0" textStyle="sectionTitle" color="text.heading" overflowWrap="anywhere">
      {editable
        // starts over with the title of the source: after it is applied, or changed in the source, or of another view
        ? <TitleField key={`${view.id} ${title}`} view={view} title={title} />
        : title}
    </styled.h1>
  )
}

function TitleField({ view, title }: { view: LikeC4ViewModel; title: string }) {
  const diagram = useDiagram()
  const [value, setValue] = useState(title)
  // until the view comes back with it
  const [applying, setApplying] = useState(false)
  // a long title wraps, but it is one line in the source
  const next = value.replace(/\s+/g, ' ').trim()

  const change = (value: string) => {
    setApplying(false)
    setValue(value)
  }
  const apply = () => {
    if (next === '' || next === title) {
      return
    }
    setApplying(true)
    diagram.triggerChange({
      op: 'change-property',
      // the title in the source has the folders of the view, the inspector shows them apart
      title: view.folder.isRoot ? next : `${view.folder.path} / ${next}`,
    })
  }

  return (
    <VStack alignItems="stretch" gap="2">
      <Textarea
        aria-label="Title"
        variant="unstyled"
        autosize
        minRows={1}
        maxRows={5}
        value={value}
        onChange={e => change(e.currentTarget.value)}
        onKeyDown={e => {
          // of an input method: it picks a word, or closes its list
          if (e.nativeEvent.isComposing) {
            return
          }
          switch (e.key) {
            case 'Enter': {
              e.preventDefault()
              apply()
              e.currentTarget.blur()
              break
            }
            case 'Escape': {
              e.preventDefault()
              change(title)
              e.currentTarget.blur()
              break
            }
          }
        }}
        classNames={{ input: fieldClass }}
      />
      {value !== title && (
        <ApplyRevert
          applying={applying}
          disabled={next === '' || next === title}
          onApply={apply}
          onRevert={() => change(title)} />
      )}
    </VStack>
  )
}

/** The text stays where the title is, the field goes around it */
const fieldClass = css({
  textStyle: 'sectionTitle',
  color: 'text.heading',
  display: 'block',
  width: '[calc(100% + 12px)]',
  marginInline: '-1.5',
  paddingInline: '1.5',
  // the title does not move when the editing starts
  paddingBlock: '0.5',
  marginBlock: '-0.5',
  // as tall as its lines, not as the inputs of Mantine
  minHeight: '0',
  borderRadius: 'sm',
  backgroundColor: 'surface.field',
  _hover: { backgroundColor: 'surface.field.hover' },
  _focus: {
    outlineWidth: 'strong',
    outlineStyle: 'solid',
    outlineColor: 'border.focus',
    outlineOffset: '[-1px]',
  },
})
