import { useDiagram } from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { useViewVariant, viewVariants } from './view-variants'

/**
 * How a dynamic view is drawn, in the inspector of the view: two buttons side by side, the current one pressed.
 * Shown only for dynamic views.
 */
export function ViewVariantSwitch() {
  const diagram = useDiagram()
  const current = useViewVariant()
  return (
    <VariantGroup role="group" aria-label="Show the view as">
      {viewVariants.map(v => (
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
