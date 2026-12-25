import type { LikeC4Model } from '@likec4/core/model'
import type { ElementShape, ViewId } from '@likec4/core/types'
import type { CSSProperties, ReactNode } from 'react'
import { css } from '@likec4/styles/css'

/** How an element is drawn: on the view shown if it is there, or as the model has it */
export type ElementLook = { shape: ElementShape; fill: string }

/**
 * In a component, prefer the `useElementLook` hook: it takes the right model.
 */
export function elementLook(
  element: LikeC4Model.Element,
  /**
   * The model of the diagram (`useLikeC4Model`), not `element.$model`.
   *
   * With a model diff selected, an element comes from the model before or after the diff, and neither has the view
   * on the screen: the elements the diff adds would lose the color and shape of the view, and `findNodeWithElement`
   * throws in the model after the diff, when its views still have nodes of the elements the diff removes.
   */
  model: LikeC4Model,
  /**
   * Current view id
   */
  viewId: ViewId | null | undefined,
): ElementLook {
  const { shape, color } = (viewId ? model.findView(viewId)?.findNodeWithElement(element.id) : null) ?? element
  return { shape, fill: model.$styles.colors(color).elements.fill }
}

const cylinder = (
  <>
    <ellipse cx="8" cy="3.75" rx="5.5" ry="2.25" />
    <path d="M2.5 5.4c0 1.4 2.5 2.4 5.5 2.4s5.5-1 5.5-2.4v6.85c0 1.25-2.5 2.25-5.5 2.25s-5.5-1-5.5-2.25z" />
  </>
)

/**
 * The shapes of the diagram (`ElementShape` there) as silhouettes of one color, to read at 16px:
 * what the diagram draws in a second tone is a gap here
 */
const shapes: Record<ElementShape, ReactNode> = {
  rectangle: <rect x="1.5" y="3" width="13" height="10" rx="2" />,
  component: (
    <>
      <path d="M5.5 3h7a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-1.75h3v-2.5h-3v-1.5h3v-2.5h-3a2 2 0 0 1 2-1.75z" />
      <rect x="1" y="5.25" width="4.5" height="1.5" rx=".5" />
      <rect x="1" y="9.25" width="4.5" height="1.5" rx=".5" />
    </>
  ),
  person: (
    <>
      <circle cx="8" cy="4.75" r="3" />
      <path d="M2.25 14.25c0-3.3 2.4-5.25 5.75-5.25s5.75 1.95 5.75 5.25z" />
    </>
  ),
  browser: (
    <>
      <path d="M1.5 5.5v-.5a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v.5z" />
      <path d="M1.5 6.75h13v4.25a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2z" />
    </>
  ),
  mobile: (
    <path
      fillRule="evenodd"
      d="M6 1.5h4a1.75 1.75 0 0 1 1.75 1.75v9.5a1.75 1.75 0 0 1-1.75 1.75h-4a1.75 1.75 0 0 1-1.75-1.75v-9.5a1.75 1.75 0 0 1 1.75-1.75zM8 11.5a.9.9 0 1 0 0 1.8a.9.9 0 1 0 0-1.8z"
    />
  ),
  cylinder,
  storage: cylinder,
  bucket: (
    <>
      <ellipse cx="8" cy="3.5" rx="6.25" ry="1.75" />
      <path d="M1.9 4.9c.7 1.1 3.1 1.9 6.1 1.9s5.4-.8 6.1-1.9l-1.7 8c-.2.95-2.1 1.6-4.4 1.6s-4.2-.65-4.4-1.6z" />
    </>
  ),
  queue: (
    <>
      <ellipse cx="3.25" cy="8" rx="1.9" ry="4.5" />
      <path d="M5.1 3.5h7.5c1.1 0 2 2 2 4.5s-.9 4.5-2 4.5h-7.5c.8-1 1.3-2.6 1.3-4.5s-.5-3.5-1.3-4.5z" />
    </>
  ),
  document: (
    <path d="M1.5 4.5a1.75 1.75 0 0 1 1.75-1.75h9.5a1.75 1.75 0 0 1 1.75 1.75v7.9c-2.3 2.2-4.6 1.4-6.5.2s-4.3-1.7-6.5-.1z" />
  ),
  agent: (
    <>
      <path d="M7.4 3.4a1.5 1.5 0 1 1 1.2 0v1.85h-1.2z" />
      <path
        fillRule="evenodd"
        d="M5 5h6a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2zM6 8.1a1 1 0 1 0 0 2a1 1 0 1 0 0-2zM10 8.1a1 1 0 1 0 0 2a1 1 0 1 0 0-2z"
      />
      <rect x=".75" y="7.5" width="1.5" height="4" rx=".75" />
      <rect x="13.75" y="7.5" width="1.5" height="4" rx=".75" />
    </>
  ),
}

const markClass = css({ flex: 'none', color: '[var(--shape-fill)]' })

/**
 * An element in a row or a title: its shape on the diagram, small, in its color.
 * The color is `--shape-fill`, for a row that mixes it with its own.
 */
export function ShapeMark({ shape, fill }: ElementLook) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      aria-hidden="true"
      data-likec4-shape={shape}
      fill="currentColor"
      className={markClass}
      style={{ '--shape-fill': fill } as CSSProperties}
    >
      {shapes[shape]}
    </svg>
  )
}
