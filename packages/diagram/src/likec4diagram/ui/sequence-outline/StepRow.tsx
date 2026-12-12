import type { ReactNode } from 'react'
import type { OutlineTreeNodeStep } from './types'
import { RichText } from '@likec4/core'
import { css, cva } from '@likec4/styles/css'
import { Box } from '@likec4/styles/jsx'
import { hstack } from '@likec4/styles/patterns'
import { IconArrowRight } from '@tabler/icons-react'
import { m } from 'motion/react'
import { useRef } from 'react'
import { MarkdownWithRefs } from '../../../components/markdown'
import { useDiagram } from '../../../hooks/safeContext'
import { recessed } from './depth-of-field'
import { SEQ_CARD_LAYOUT_ID } from './motion'

/** A step the walkthrough is not on: one line, clickable, recessed with its level. */
export function StepRow({ node, recession, active }: {
  active: boolean
  node: OutlineTreeNodeStep
  recession: number
}) {
  const diagram = useDiagram()

  if (active) {
    return <ActiveStepCard node={node} />
  }

  const { stepnum, source, target, label, notes } = node.nodeProps
  return (
    <m.div
      layout
      className={css(recessed, {
        width: '100%',
        paddingInline: '1.5',
        paddingBlock: '1.5',
        rounded: 'sm',
        cursor: 'pointer',
        color: 'text',
        userSelect: 'none',
        _hover: {
          background: '[var(--colors-color-palette-hovered, {colors.surface.sunken})]',
        },
      })}
      data-step
      style={{ ['--seq-r' as string]: recession }}
      onClick={() => diagram.walkthroughStep({ step: node.value })}
    >
      <m.div layout="position" className={hstack({ alignItems: 'baseline', gap: '2', width: '100%' })}>
        <StepBadge>{stepnum}</StepBadge>
        <StepTitle>{label ?? `${source} → ${target}`}</StepTitle>
        {notes && <NotesDot />}
      </m.div>
    </m.div>
  )
}

/** The step you are on: lifted onto its own surface, with room for its notes. */
const ActiveStepCard = ({ node }: { node: OutlineTreeNodeStep }) => {
  const ref = useRef<HTMLDivElement>(null)
  const { stepnum, source, target, label, notes } = node.nodeProps

  return (
    <m.div
      ref={ref}
      layoutId={SEQ_CARD_LAYOUT_ID}
      // Position only: the card's height changes with its notes, and animating that would
      // stretch the text inside it.
      layout="position"
      // Anchor to bottom-left so the card grows upward as notes appear
      layoutAnchor={{ x: 0, y: 1 }}
      onLayoutAnimationStart={() => {
        ref.current?.scrollIntoView({
          block: 'nearest',
          behavior: 'instant',
        })
      }}
      className={css({
        marginBlock: '1',
        marginInlineEnd: '1',
        paddingInline: '3',
        paddingBlock: '2.5',
        rounded: 'md',
        background: '[var(--colors-color-palette-label, {colors.surface.sunken})]',
        boxShadow: 'md',
        cursor: 'default',
        scrollMarginTop: '4',
        scrollMarginBottom: '4',
        position: 'relative',
      })}
      data-step
    >
      <m.div
        layout
        className={hstack({
          alignItems: 'baseline',
          gap: '2',
          width: '100%',
        })}>
        <StepBadge active>{stepnum}</StepBadge>
        <StepTitle active>{label ?? `${source} → ${target}`}</StepTitle>
      </m.div>
      {label && (
        <div
          className={css({
            marginTop: '1',
            marginLeft: '[30px]',
            textStyle: 'dimmed.xxs',
            fontSize: '[8px]',
            color: '[color-mix(in srgb, {colors.text}, transparent 20%)]',
            fontWeight: 'medium',
            letterSpacing: 'caps.sm',
            textTransform: 'uppercase',
            userSelect: 'none',
          })}>
          {source}
          <IconArrowRight
            size={10}
            className={css({
              display: 'inline',
              verticalAlign: '[-0.15em]',
              marginInline: '1',
            })} />
          {target}
        </div>
      )}
      {notes && (
        <MarkdownWithRefs
          value={RichText.from(notes)}
          fontSize={'md'}
          textScale={0.95}
          className={css({
            marginTop: '2.5',
            paddingTop: '2.5',
            paddingBottom: '2',
            borderTop: 'subtle',
            color: 'text',
          })}
          style={{
            borderTopColor: 'oklch(from var(--_border-color) l c h / 25%)',
            ['--_border-color' as string]: 'var(--colors-color-palette-border, var(--colors-border-subtle))',
          }}
        />
      )}
    </m.div>
  )
}

const stepBadgeCss = cva({
  base: {
    flex: 'none',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: '[20px]',
    height: '[18px]',
    paddingInline: '1',
    rounded: 'sm',
    bg: 'surface.sunken',
    color: 'text.dimmed',
    fontSize: '[10px]',
    fontWeight: 'bold',
    fontVariantNumeric: 'tabular-nums',
    userSelect: 'none',
  },
  variants: {
    active: {
      true: {
        minWidth: '[22px]',
        height: '[20px]',
        // Composited over the panel rather than the tinted card, so the alpha lands predictably.
        background: '[linear-gradient(var(--seq-badge-bg), var(--seq-badge-bg)), {colors.likec4.panel.bg}]',
        color: '[var(--seq-badge-fg)]',
        fontSize: '[11px]',
      },
      false: {
        // step inside flow should have luminosity blend mode
        ':where([data-flow]) &': {
          mixBlendMode: 'luminosity',
        },
      },
    },
  },
})

const stepTitleCss = cva({
  base: {
    flex: '1',
    minWidth: '0',
    whiteSpace: 'pre-line',
    overflowWrap: 'anywhere',
  },
  variants: {
    active: {
      true: {
        fontSize: 'md',
        fontWeight: 'medium',
        lineHeight: '[20px]',
        color: 'text',
        textWrap: 'balance',
      },
      false: {
        fontSize: 'xs',
        lineHeight: '[18px]',
      },
    },
  },
})

/** The step number pill. The active one carries the shared `layoutId`, so it travels between steps. */
const StepBadge = ({ children, active = false }: { children: ReactNode; active?: boolean }) => (
  <m.div
    layout="preserve-aspect"
    layoutAnchor={{ x: 0.5, y: 0.5 }}
    className={stepBadgeCss({ active })}>
    {children}
  </m.div>
)

const StepTitle = ({ children, active = false }: { children: ReactNode; active?: boolean }) =>
  <m.div
    layout="preserve-aspect"
    layoutAnchor={{ x: 0.5, y: 0.5 }}
    className={stepTitleCss({ active })}>
    {children}
  </m.div>

/** Marks a step that carries notes, without letting the note reflow the list. */
const NotesDot = () => (
  <Box
    css={{
      flex: 'none',
      alignSelf: 'flex-start',
      boxSize: '[5px]',
      marginTop: '[7px]',
      rounded: 'pill',
      bg: 'text.dimmed',
    }}
  />
)
