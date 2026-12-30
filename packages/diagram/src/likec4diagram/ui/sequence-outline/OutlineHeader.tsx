import type { scalar } from '@likec4/core'
import { RichText } from '@likec4/core'
import { css } from '@likec4/styles/css'
import { Box, HStack, styled, Txt, VStack } from '@likec4/styles/jsx'
import { CloseButton, Spoiler } from '@mantine/core'
import { IconDirectionSignFilled } from '@tabler/icons-react'
import { MarkdownWithRefs } from '../../../components/markdown'
import { useDiagram } from '../../../hooks/safeContext'
import { useOutlineHost } from './OutlineHost'
import { useSelectContext } from './StoreProvider'

// export type OutlineHeaderProps = {
//   title: string | null
//   description: scalar.MarkdownOrString | null
//   /** Global number of the step the walkthrough is on (1-based). */
//   stepnum: number
//   stepCount: number
// }

/**
 * View title, walkthrough progress and the (optional) view description; the close button stops the walkthrough.
 * Only the description, if the host has the rest.
 */
export const OutlineHeader = () => {
  const diagram = useDiagram()
  const { controls } = useOutlineHost()
  const { title, description, stepnum, stepCount } = useSelectContext(s => ({
    title: s.title,
    description: s.description,
    stepnum: s.stepNum,
    stepCount: s.stepCount,
  }))
  if (!controls) {
    return description && (
      <styled.div css={{ width: '100%', paddingInline: '2.5', paddingBlock: '2', borderBottom: 'panel' }}>
        <Description value={description} />
      </styled.div>
    )
  }
  const pad = String(stepCount).length
  return (
    <VStack
      css={{
        gap: '2.5',
        width: '100%',
        paddingInline: '2.5',
        paddingBlock: '2',
        borderBottom: 'panel',
      }}>
      <HStack
        css={{
          gap: '2.5',
          alignItems: 'flex-start',
          width: '100%',
          padding: '0',
        }}
      >
        <Box
          css={{
            flex: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxSize: '[20px]',
            rounded: 'sm',
            colorPalette: 'subflow.loop',
            bg: 'colorPalette.label',
            color: 'colorPalette.text',
          }}
        >
          <IconDirectionSignFilled size={14} />
        </Box>
        <VStack css={{ gap: '0', alignItems: 'stretch', flex: '1', minWidth: '0' }}>
          <styled.div
            css={{
              fontSize: 'sm',
              fontWeight: 'semibold',
              color: 'text',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {title ?? 'Sequence'}
          </styled.div>
          <styled.div
            css={{
              marginTop: '0.5',
              textStyle: 'count',
              userSelect: 'none',
            }}
          >
            Step {String(stepnum).padStart(pad, '0')} / {stepCount}
          </styled.div>
          <Box
            css={{
              height: '[2px]',
              marginTop: '1.5',
              rounded: 'xs',
              bg: 'border.subtle',
              overflow: 'hidden',
            }}
          >
            <styled.div
              css={{
                height: '100%',
                rounded: 'xs',
                bg: 'accent.filled',
                transitionProperty: '[width]',
                transition: 'slow',
              }}
              style={{ width: `${stepnum / stepCount * 100}%` }}
            />
          </Box>
        </VStack>
        <Box
          css={{
            flex: 'none',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <CloseButton size="sm" onClick={() => diagram.stopWalkthrough()} />
        </Box>
      </HStack>
      {description && <Description value={description} />}
    </VStack>
  )
}

/** The description of the view: folded to one line, until the reader asks for the rest */
const Description = ({ value }: { value: scalar.MarkdownOrString }) => (
  <Spoiler
    showLabel={<Txt textStyle="caption" color="inherit">show description</Txt>}
    hideLabel={<Txt textStyle="caption" color="inherit">hide</Txt>}
    maxHeight={16}
  >
    <MarkdownWithRefs
      value={RichText.from(value)}
      className={css({
        color: 'text.dimmed',
      })}
      fontSize={'xs'}
    />
  </Spoiler>
)
