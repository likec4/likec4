import type { LikeC4Model } from '@likec4/core/model'
import { styled } from '@likec4/styles/jsx'
import { Fragment } from 'react'
import { InlineButton } from '../ui/buttons'

/**
 * The steps of the path, on one line. Where they do not fit, the long names are cut first, down to a few letters:
 * a short one cut by a letter says nothing (`EU` as `E…`). The short ones give only when no long one can
 */
const Steps = styled('span', {
  base: {
    display: 'inline-flex',
    alignItems: 'baseline',
    gap: '1',
    minWidth: '0',
    '& > [data-long]': {
      // so much more than the others that they lose nothing
      flexShrink: '[1000000]',
      minWidth: '[3ch]',
    },
  },
})

/** A name longer than this is cut before the shorter ones (CSS does not see the length of a text) */
const LONG_NAME = 8

/**
 * The name of a node of the path: no wider than a short name, a long one is cut (the `title` of its button
 * has it whole). It takes the color and the weight of the button
 */
const Step = styled('span', {
  base: {
    display: 'block',
    maxWidth: '[112px]',
    truncate: true,
  },
})

const Slash = styled('span', {
  base: {
    flex: 'none',
    color: 'text.dimmed',
    fontWeight: 'normal',
  },
})

/** The frame of the chip, as of the outline button. It does not answer the pointer: its steps do */
const Place = styled('span', {
  base: {
    textStyle: 'control',
    fontWeight: 'medium',
    display: 'inline-flex',
    alignItems: 'center',
    maxWidth: '100%',
    height: 'control.xxs',
    paddingInline: '2',
    border: 'default',
    borderRadius: 'sm',
  },
})

/**
 * Where a deployed instance or a deployment node is, as a chip: the path of the nodes it is in, from the outermost
 * to the one that holds it. The nodes above are dimmed, the name of the node that holds it reads first.
 * Every node of the path is a button
 */
export function DeployedTo({ of, onShow }: {
  of: LikeC4Model.DeploymentElement
  /** A node of the path is clicked */
  onShow: (node: LikeC4Model.DeploymentNode) => void
}) {
  const nodes = [...of.ancestors()].reverse()
  return (
    <Place>
      <Steps>
        {nodes.map((node, i) => {
          const holds = i === nodes.length - 1
          const long = node.title.length > LONG_NAME && { 'data-long': '' }
          return (
            <Fragment key={node.id}>
              {i > 0 && <Slash aria-hidden="true">/</Slash>}
              <InlineButton
                type="button"
                title={node.title}
                onClick={() => onShow(node)}
                dimmed={!holds}
                {...!holds && { fontWeight: 'normal' }}
                {...long}
                // the fill of the hover stays inside the frame: the 3px of the recipe go over its border
                _hover={{ outlineWidth: 'strong' }}
              >
                <Step>{node.title}</Step>
              </InlineButton>
            </Fragment>
          )
        })}
      </Steps>
    </Place>
  )
}
