import type { DynamicViewDisplayVariant } from '@likec4/core/types'
import { selectDiagramContext, selectDiagramSnapshot, useDiagram, useDiagramSelector } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { Menu, MenuDropdown, MenuItem, MenuTarget } from '@mantine/core'
import { type Icon, createReactComponent, IconCheck, IconChevronDown, IconSchema } from '@tabler/icons-react'
import { useNavigate, useParams, useSearch } from '@tanstack/react-router'
import { useEffect } from 'react'
import { menuRowClass } from '../../components/view-page/menu-styles'
import { useTabSelector } from './ctx'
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

const variants: ReadonlyArray<{
  value: DynamicViewDisplayVariant
  label: string
  hint: string
  icon: Icon
}> = [
  { value: 'diagram', label: 'Diagram', hint: 'Elements and relationships', icon: IconSchema },
  { value: 'sequence', label: 'Sequence', hint: 'Steps as a sequence diagram', icon: IconSequence },
]

const selectVariant = selectDiagramContext(
  s => s.view._type === 'dynamic' ? s.dynamicViewVariant : null,
)

/**
 * How a dynamic view is drawn, in the inspector of the view: two buttons side by side, the current one pressed.
 * Shown only for dynamic views.
 */
export function ViewVariantSwitch() {
  const diagram = useDiagram()
  const current = useDiagramSelector(selectVariant)
  if (!current) {
    return null
  }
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
  if (!current) {
    return null
  }
  const active = variants.find(v => v.value === current) ?? variants[0]!

  return (
    <>
      <Menu position="bottom-end" width={240}>
        <MenuTarget>
          <TextButton title="Show the view as a diagram or a sequence">
            <active.icon size={16} stroke={1.5} />
            {active.label}
            <styled.span display="inline-flex" color="text.dimmed">
              <IconChevronDown size={13} stroke={1.5} />
            </styled.span>
          </TextButton>
        </MenuTarget>
        <MenuDropdown aria-label="Show the view as">
          {variants.map(v => {
            const checked = v.value === current
            return (
              <MenuItem
                key={v.value}
                role="menuitemradio"
                aria-checked={checked}
                className={menuRowClass}
                leftSection={
                  <styled.span display="inline-flex" width="[14px]" color="text.link">
                    {checked && <IconCheck size={14} stroke={2} />}
                  </styled.span>
                }
                onClick={() => diagram.switchDynamicViewVariant(v.value)}
              >
                <styled.span display="flex" flexDirection="column" gap="0.5" minWidth="0">
                  <styled.span fontWeight="medium">{v.label}</styled.span>
                  <styled.span textStyle="caption" color="text.dimmed">{v.hint}</styled.span>
                </styled.span>
              </MenuItem>
            )
          })}
        </MenuDropdown>
      </Menu>
      {/* the tools of the view apart from those of the app */}
      <Separator aria-hidden />
    </>
  )
}

const selectShown = selectDiagramSnapshot(s => ({
  viewId: s.context.view.id,
  variant: s.context.view._type === 'dynamic' ? s.context.dynamicViewVariant : null,
}))

/**
 * Keeps the `dynamic` search parameter as the tab on screen draws its dynamic view, whichever control switched it,
 * so the URL opens the view the same way (absent is a sequence, see the route); drops it for other views.
 * Waits while the URL is already on another tab or view: the diagram shown is still the one left.
 */
export function DynamicViewVariantInUrl() {
  // from the route of the shell: `to: './'` stays on it
  const navigate = useNavigate({ from: '/project/$projectId/next/$viewId' })
  const tabId = useTabSelector(s => s.context.id)
  const { viewId, variant } = useDiagramSelector(selectShown)
  const url = useSearch({
    from: '/project/$projectId/next/$viewId',
    select: s => ({ tab: s.tab, dynamic: s.dynamic }),
  })
  const urlViewId = useParams({
    from: '/project/$projectId/next/$viewId',
    select: p => p.viewId,
    // a branded id is not JSON: the types of `select` ask for JSON unless structural sharing is off
    structuralSharing: false,
  })

  // what the URL should say: `undefined` for a sequence (the default) and for other views
  const dynamic = variant === 'diagram' ? variant : undefined
  const upToDate = url.tab !== tabId || urlViewId !== viewId || url.dynamic === dynamic
    || (variant === 'sequence' && url.dynamic === 'sequence')

  useEffect(() => {
    if (upToDate) {
      return
    }
    void navigate({
      to: './',
      search: prev => ({ ...prev, dynamic }),
      replace: true,
      viewTransition: false,
      resetScroll: false,
    })
  }, [navigate, upToDate, dynamic])

  return null
}
