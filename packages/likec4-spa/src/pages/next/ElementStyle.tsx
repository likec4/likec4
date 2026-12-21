import type { BorderStyle, ComputedNodeStyle, Fqn, NodeId, Size, ThemeColor, ViewChange } from '@likec4/core/types'
import { type ElementShape, ElementShapes, Sizes } from '@likec4/core/styles'
import {
  selectDiagramSnapshot,
  selectEditToggle,
  useCallbackRef,
  useDiagram,
  useDiagramSelector,
  useLikeC4Styles,
} from '@likec4/diagram'
import { styled } from '@likec4/styles/jsx'
import { Menu, MenuDropdown, MenuItem, MenuTarget, SegmentedControl, Slider } from '@mantine/core'
import { IconCheck, IconChevronDown } from '@tabler/icons-react'
import { deepEqual } from 'fast-equals'
import { Fragment, useState } from 'react'
import { keys } from 'remeda'
import { FactList } from './Inspector'
import { TextButton } from './ui'

/**
 * Copy of the node toolbar of the diagram (`custom/nodes/toolbar`), laid out for the inspector:
 * the style of an element in the view, while the diagram is edited.
 */

type StyleChange = ViewChange.ChangeElementStyle['style']

/** A node of a model element, whose style can be changed */
type EditableNode = {
  id: NodeId
  fqn: Fqn
  compound: boolean
  color: ThemeColor
  shape: ElementShape
  hasIcon: boolean
  style: ComputedNodeStyle
}

/**
 * The nodes of the model elements, while the diagram is edited (none otherwise)
 */
const selectEditableNodes = selectDiagramSnapshot((snapshot): EditableNode[] => {
  const { available, disabled, editing } = selectEditToggle(snapshot)
  if (!available || disabled || !editing) {
    return []
  }
  return snapshot.context.xynodes.flatMap((node): EditableNode[] => {
    switch (node.type) {
      case 'element':
      case 'compound-element':
      case 'seq-actor': {
        const { data } = node
        if (!data.modelFqn) {
          return []
        }
        return [{
          id: data.id,
          fqn: data.modelFqn,
          compound: node.type === 'compound-element',
          // a node of a model element has a color of the theme
          color: data.color as ThemeColor,
          shape: data.shape,
          hasIcon: !!data.icon && data.icon !== 'none',
          style: data.style ?? {},
        }]
      }
      default:
        return []
    }
  })
}, deepEqual)

/**
 * The node of the element in the view, while the diagram is edited: null when it is not edited,
 * or the element is not a node of the view
 */
export function useEditableNode(fqn: Fqn): EditableNode | null {
  return useDiagramSelector(selectEditableNodes).find(n => n.fqn === fqn) ?? null
}

/**
 * Previews a color on the node while it is picked, and changes the style:
 * the node at once, the view through the editor (a style rule for the element)
 */
function useStyleHandlers(node: EditableNode) {
  const diagram = useDiagram()
  const [originalColor, setOriginalColor] = useState<ThemeColor | null>(null)

  const previewColor = useCallbackRef((color: ThemeColor | null) => {
    if (color === null) {
      if (!originalColor) return
      setOriginalColor(null)
      diagram.updateNodeData(node.id, { color: originalColor })
      return
    }
    setOriginalColor(value => value ?? node.color)
    diagram.updateNodeData(node.id, { color })
  })

  const change = useCallbackRef((style: StyleChange) => {
    const { shape, color, ...rest } = style
    diagram.updateNodeData(node.id, {
      ...(shape && { shape }),
      ...(color && { color }),
      style: rest,
    })
    diagram.triggerChange({
      op: 'change-element-style',
      style,
      targets: [node.fqn],
    })
  })

  return {
    color: originalColor ?? node.color,
    previewColor,
    change,
  }
}

const SemanticColors: ReadonlyArray<ThemeColor> = ['primary', 'secondary', 'muted']

const SortedShapes = [...ElementShapes].sort()

const borderStyles = [
  { label: 'Solid', value: 'solid' },
  { label: 'Dashed', value: 'dashed' },
  { label: 'Dotted', value: 'dotted' },
  { label: 'None', value: 'none' },
] satisfies Array<{ label: string; value: BorderStyle }>

const isBorderStyle = (value: string): value is BorderStyle => borderStyles.some(b => b.value === value)

const sizeOptions = Sizes.map(size => ({ label: size, value: size }))

const isSize = (value: string): value is Size => Sizes.some(s => s === value)

/** The sizes of a node, and their labels */
const sizeProperties = [
  { key: 'size', label: 'Size' },
  { key: 'padding', label: 'Padding' },
  { key: 'textSize', label: 'Text size' },
  { key: 'iconSize', label: 'Icon size' },
] as const

/**
 * The style of the element in the view: color, shape and sizes (not of a compound), border, opacity (of a compound)
 */
export function ElementStyle({ node }: { node: EditableNode }) {
  const { color, previewColor, change } = useStyleHandlers(node)
  // the sizes the node is drawn with: its own, or the defaults of the theme
  const { sizes } = useLikeC4Styles().nodeSizes(node.style)
  const opacity = node.style.opacity ?? 100
  // a compound with opacity is dashed, unless its border is set
  const border = node.style.border ?? (node.compound && opacity < 99 ? 'dashed' : 'none')
  return (
    // the segmented controls lift their labels with a z-index: keep it inside, under the sticky head of the inspector
    <FactList alignItems="center" isolation="isolate">
      <dt>Color</dt>
      <dd>
        <ColorSwatches
          current={color}
          onPreview={previewColor}
          onPick={picked => {
            previewColor(null)
            if (picked !== node.color) {
              change({ color: picked })
            }
          }}
        />
      </dd>
      {node.compound && (
        <>
          <dt>Opacity</dt>
          <dd>
            <OpacitySlider key={opacity} opacity={opacity} onChange={value => change({ opacity: value })} />
          </dd>
        </>
      )}
      {!node.compound && (
        <>
          <dt>Shape</dt>
          <dd>
            <ShapeMenu current={node.shape} onPick={shape => change({ shape })} />
          </dd>
        </>
      )}
      <dt>Border</dt>
      <dd>
        <SegmentedControl
          size="xs"
          withItemsBorders={false}
          value={border}
          onChange={value => {
            if (isBorderStyle(value)) {
              change({ border: value })
            }
          }}
          data={borderStyles}
        />
      </dd>
      {!node.compound && sizeProperties.map(({ key, label }) =>
        // the icon size only matters with an icon
        key === 'iconSize' && !node.hasIcon ? null : (
          <Fragment key={key}>
            <dt>{label}</dt>
            <dd>
              <SegmentedControl
                size="xs"
                withItemsBorders={false}
                value={sizes[key]}
                onChange={value => {
                  if (isSize(value)) {
                    change({ [key]: value })
                  }
                }}
                data={sizeOptions}
              />
            </dd>
          </Fragment>
        )
      )}
    </FactList>
  )
}

/**
 * Colors of the theme: the semantic ones first. Hovering previews a color on the node
 */
function ColorSwatches({ current, onPreview, onPick }: {
  current: ThemeColor
  onPreview: (color: ThemeColor | null) => void
  onPick: (color: ThemeColor) => void
}) {
  const { theme } = useLikeC4Styles()
  const others = keys(theme.colors).filter(color => !SemanticColors.includes(color))
  const swatch = (color: ThemeColor) => {
    const checked = color === current
    return (
      <SwatchButton
        key={color}
        type="button"
        title={color}
        aria-label={color}
        aria-pressed={checked}
        style={{ backgroundColor: theme.colors[color].elements.fill }}
        onMouseEnter={() => onPreview(color)}
        onFocus={() => onPreview(color)}
        onClick={() => onPick(color)}
      >
        {checked && <IconCheck size={11} stroke={3} />}
      </SwatchButton>
    )
  }
  return (
    <styled.div
      display="flex"
      flexDirection="column"
      gap="2"
      paddingBlock="1"
      onMouseLeave={() => onPreview(null)}
      onBlur={() => onPreview(null)}
    >
      <styled.div display="flex" flexWrap="wrap" gap="1.5">{SemanticColors.map(swatch)}</styled.div>
      <styled.div display="flex" flexWrap="wrap" gap="1.5">{others.map(swatch)}</styled.div>
    </styled.div>
  )
}

const SwatchButton = styled('button', {
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flex: 'none',
    width: '[18px]',
    height: '[18px]',
    padding: '0',
    border: 'none',
    borderRadius: '[50%]',
    color: '[#fff]',
    cursor: 'pointer',
    boxShadow: '[inset 0 0 0 1px rgb(0 0 0 / 0.12)]',
    outlineOffset: '[2px]',
  },
})

function ShapeMenu({ current, onPick }: { current: ElementShape; onPick: (shape: ElementShape) => void }) {
  return (
    <Menu position="bottom-start" width={180}>
      <MenuTarget>
        <TextButton layerStyle="surface.sunken" title="Shape of the element in this view">
          {current}
          <styled.span display="inline-flex" color="text.dimmed">
            <IconChevronDown size={13} stroke={1.5} />
          </styled.span>
        </TextButton>
      </MenuTarget>
      <MenuDropdown aria-label="Shape">
        {SortedShapes.map(shape => {
          const checked = shape === current
          return (
            <MenuItem
              key={shape}
              role="menuitemradio"
              aria-checked={checked}
              rightSection={checked ? <IconCheck size={13} stroke={2} /> : undefined}
              onClick={() => onPick(shape)}
            >
              {shape}
            </MenuItem>
          )
        })}
      </MenuDropdown>
    </Menu>
  )
}

/** Changes the view once the slider is released, not on every step */
function OpacitySlider({ opacity, onChange }: { opacity: number; onChange: (opacity: number) => void }) {
  const [value, setValue] = useState(opacity)
  return (
    <Slider
      size="sm"
      maw={200}
      label={v => `${v}%`}
      value={value}
      onChange={setValue}
      onChangeEnd={onChange}
    />
  )
}
