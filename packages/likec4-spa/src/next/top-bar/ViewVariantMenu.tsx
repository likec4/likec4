import { useDiagram } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { Menu, MenuDropdown, MenuTarget } from '@mantine/core'
import { IconChevronDown } from '@tabler/icons-react'
import { useViewVariant, viewVariants } from '../controls/view-variants'
import { TextButton } from '../ui/buttons'
import { MenuRadioItem } from '../ui/MenuRadioItem'
import { Separator } from '../ui/Separator'

/**
 * How a dynamic view is drawn: as a diagram or as a sequence, in the top bar. Shown only for dynamic views.
 * The variant is the diagram's, so it is saved with the tab and comes back with it.
 */
export function ViewVariantMenu() {
  const diagram = useDiagram()
  const current = useViewVariant()
  const active = viewVariants.find(v => v.value === current) ?? viewVariants[0]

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
          {viewVariants.map(v => (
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
