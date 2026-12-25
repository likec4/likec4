import { selectDiagramContext, useDiagram, useDiagramSelector } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { Menu, MenuDropdown, MenuTarget } from '@mantine/core'
import { createReactComponent, IconChevronDown, IconSchema } from '@tabler/icons-react'
import { MenuRadioItem } from './MenuRadioItem'
import { Separator, TextButton } from './ui'

/** A sequence diagram: two lifelines, a call and its response */
const IconSequence = createReactComponent('outline', 'likec4-sequence', 'Likec4Sequence', [
  ['path', { d: 'M6 3v18', key: 'svg-0' }],
  ['path', { d: 'M18 3v18', key: 'svg-1' }],
  ['path', { d: 'M6 8h12', key: 'svg-2' }],
  ['path', { d: 'M15 5l3 3l-3 3', key: 'svg-3' }],
  ['path', { d: 'M18 16h-12', key: 'svg-4' }],
  ['path', { d: 'M9 13l-3 3l3 3', key: 'svg-5' }],
])

const variants = [
  { value: 'diagram', label: 'Diagram', hint: 'Elements and relationships', icon: IconSchema },
  { value: 'sequence', label: 'Sequence', hint: 'Steps as a sequence diagram', icon: IconSequence },
] as const

const selectVariant = selectDiagramContext(
  s => s.dynamicViewVariant,
)

/**
 * How a dynamic view is drawn, in the inspector of the view: two buttons side by side, the current one pressed.
 * Shown only for dynamic views.
 */
export function ViewVariantSwitch() {
  const diagram = useDiagram()
  const current = useDiagramSelector(selectVariant)
  return (
    <VariantGroup role="group" aria-label="Show the view as">
      {variants.map(v => (
        <VariantButton
          key={v.value}
          type="button"
          aria-pressed={v.value === current}
          onClick={() => diagram.switchDynamicViewVariant(v.value)}
        >
          <v.icon size={14} stroke={1.5} />
          {v.label}
        </VariantButton>
      ))}
    </VariantGroup>
  )
}

const VariantGroup = styled('div', {
  base: {
    display: 'inline-flex',
    flex: 'none',
    padding: '0.5',
    gap: '0.5',
    borderRadius: 'sm',
    backgroundColor: 'surface.sunken',
  },
})

const VariantButton = styled('button', {
  base: {
    textStyle: 'caption',
    fontWeight: 'medium',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1.5',
    height: '[28px]',
    paddingInline: '2.5',
    border: 'none',
    borderRadius: 'xs',
    background: 'transparent',
    color: 'text.dimmed',
    cursor: 'pointer',
    _hover: { color: 'control.text.hover' },
    '&[aria-pressed=true]': { backgroundColor: 'control', color: 'text.bright', boxShadow: 'xs' },
  },
})

/**
 * How a dynamic view is drawn: as a diagram or as a sequence, in the top bar. Shown only for dynamic views.
 * The variant is the diagram's, so it is saved with the tab and comes back with it.
 */
export function ViewVariantMenu() {
  const diagram = useDiagram()
  const current = useDiagramSelector(selectVariant)
  const active = variants.find(v => v.value === current) ?? variants[0]

  return (
    <>
      <Menu position="bottom-end" width={240}>
        <MenuTarget>
          <TextButton
            title="Show the view as a diagram or a sequence"
            // narrow: the icon only, the label stays for assistive technology
            css={{ mdDown: { paddingInline: '0', aspectRatio: '1', justifyContent: 'center' } }}
          >
            <active.icon size={16} stroke={1.5} />
            <styled.span mdDown={{ srOnly: true }}>{active.label}</styled.span>
            <styled.span display="inline-flex" color="text.dimmed" mdDown={{ display: 'none' }}>
              <IconChevronDown size={13} stroke={1.5} />
            </styled.span>
          </TextButton>
        </MenuTarget>
        <MenuDropdown aria-label="Show the view as">
          {variants.map(v => (
            <MenuRadioItem
              key={v.value}
              checked={v.value === current}
              label={v.label}
              hint={v.hint}
              onClick={() => diagram.switchDynamicViewVariant(v.value)}
            />
          ))}
        </MenuDropdown>
      </Menu>
      {/* the tools of the view apart from those of the app */}
      <Separator aria-hidden />
    </>
  )
}
