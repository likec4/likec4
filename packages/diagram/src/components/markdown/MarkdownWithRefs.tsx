import type { RichTextOrEmpty } from '@likec4/core/types'
import type { MarkdownProps } from '../../base-primitives/Markdown'
import { isRichText } from '@likec4/core/types'
import { css, cx } from '@likec4/styles/css'
import { styled } from '@likec4/styles/jsx'
import { button } from '@likec4/styles/recipes'
import { token } from '@likec4/styles/tokens'
import { Popover, PopoverDropdown, usePopoverContext } from '@mantine/core'
import { IconArrowRight } from '@tabler/icons-react'
import { useAtom } from '@xstate/store-react'
import { deepEqual, shallowEqual } from 'fast-equals'
import {
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
  Fragment,
  memo,
  useEffect,
  useLayoutEffect,
  useMemo,
} from 'react'
import { hasAtLeast } from 'remeda'
import { Markdown } from '../../base-primitives/Markdown'
import { useEnabledFeatures } from '../../context/DiagramFeatures'
import { IconRenderer } from '../../context/IconRenderer'
import { useOptionalLikeC4Model } from '../../context/LikeC4ModelContext'
import { useRootContainerRef } from '../../context/RootContainerContext'
import { useCallbackRef } from '../../hooks'
import { type MarkdownRefActions, useDiagramMarkdownRefActions } from '../../hooks/useDiagramMarkdownRefActions'
import { ViewIcon } from '../ViewIcon'
import {
  type MarkdownRefPreview,
  type MarkdownRefResolver,
  type ResolvedMarkdownRef,
  createMarkdownRefResolver,
  resolveMarkdownRefs,
} from './markdown-refs'
import { type Interactivity, useMarkdownRefsInteractivity } from './useMarkdownRefsInteractivity'

const refsStyles = css({
  '& :where([data-likec4-ref-state="link"])': {
    cursor: 'pointer',
    _focusVisible: {
      outlineWidth: 'strong',
      outlineStyle: 'solid',
      outlineColor: 'border.focus',
      outlineOffset: '[1px]',
      borderRadius: 'xs',
    },
  },
  '& :where([data-likec4-ref-state="missing"])': {
    opacity: '0.6',
    textDecorationLine: 'underline',
    textDecorationStyle: 'dotted',
    textUnderlineOffset: '2px',
  },
})

type MarkdownWithRefsProps = Omit<MarkdownProps, 'value'> & {
  /**
   * Markdown, or HTML that `markdownToHtml` made of it earlier
   */
  value: RichTextOrEmpty | { html: string }
  /**
   * What links to elements and views do, instead of the diagram's (element details, navigation);
   * a `null` action renders its refs as plain text. Keep the object stable (memoized).
   */
  refActions?: MarkdownRefActions | undefined
}

/**
 * Markdown with links to elements and views (`[[fqn]]`, `[[view:id]]`), resolved against the model:
 * a ref is shown with the icon of what it links to, and opens it on a click
 */
export const MarkdownWithRefs = memo<MarkdownWithRefsProps>(({ value, refActions, ...props }) => {
  if (isRichText(value) && (value.isEmpty || !value.isMarkdown)) {
    return <Markdown {...props} value={value} />
  }
  return <GuardedMarkdown {...props} refActions={refActions} html={value.html} />
}, ({ value: prevValue, ...prev }, { value: nextValue, ...next }) => {
  const sameValue = isRichText(prevValue)
    ? prevValue.equals(nextValue)
    : !isRichText(nextValue) && prevValue.html === nextValue.html
  return sameValue && shallowEqual(prev, next)
})
MarkdownWithRefs.displayName = 'MarkdownWithRefs'

function GuardedMarkdown(
  { html, refActions, ...props }: Omit<MarkdownWithRefsProps, 'value'> & { html: string },
) {
  const model = useOptionalLikeC4Model()
  const features = useEnabledFeatures()
  const canOpenElement = refActions ? refActions.openElement !== null : features.enableElementDetails
  const canOpenView = refActions ? refActions.openView !== null : features.enableNavigateTo

  const resolver = useMemo(
    () => createMarkdownRefResolver(model, { elements: canOpenElement, views: canOpenView }),
    [model, canOpenElement, canOpenView],
  )

  const resolvedValue = useMemo(
    () => ({ html: resolveMarkdownRefs(html, resolver) }),
    [html, resolver],
  )

  const hasRefs = resolvedValue.html.includes('data-likec4-ref')

  if (!hasRefs) {
    return <Markdown {...props} value={resolvedValue} />
  }
  return <MarkdownWithExistingRefs {...props} value={resolvedValue} resolver={resolver} refActions={refActions} />
}

function MarkdownWithExistingRefs(
  { className, resolver, refActions, onClick, onKeyDown, onMouseOver, onMouseOut, onFocus, onBlur, ...props }:
    & Omit<MarkdownProps, 'value'>
    & {
      value: { html: string }
      resolver: MarkdownRefResolver
      refActions: MarkdownRefActions | undefined
    },
) {
  const diagramActions = useDiagramMarkdownRefActions()
  const actions = refActions ?? diagramActions

  // Element refs are links when element details are enabled, view refs when navigation is enabled
  const interactivity = useMarkdownRefsInteractivity(actions, resolver)

  const handlers = {
    onClick: useCallbackRef((e: MouseEvent<HTMLDivElement>) => {
      if (!interactivity.activate(e)) {
        onClick?.(e)
      }
    }),
    onKeyDown: useCallbackRef((e: KeyboardEvent<HTMLDivElement>) => {
      if (e.key !== 'Enter' || !interactivity.activate(e)) {
        onKeyDown?.(e)
      }
    }),
    onMouseOver: useCallbackRef((e: MouseEvent<HTMLDivElement>) => {
      interactivity.open(e.target, OPEN_DELAY)
      onMouseOver?.(e)
    }),
    onMouseOut: useCallbackRef((e: MouseEvent<HTMLDivElement>) => {
      const from = interactivity.closestRef(e.target)
      if (from && !(e.relatedTarget instanceof Node && from.contains(e.relatedTarget))) {
        interactivity.close(CLOSE_DELAY)
      }
      onMouseOut?.(e)
    }),
    onFocus: useCallbackRef((e: FocusEvent<HTMLDivElement>) => {
      interactivity.open(e.target)
      onFocus?.(e)
    }),
    onBlur: useCallbackRef((e: FocusEvent<HTMLDivElement>) => {
      if (!interactivity.isInsidePreview(e.relatedTarget)) {
        interactivity.close()
      }
      onBlur?.(e)
    }),
  }

  return (
    <>
      <Markdown
        {...props}
        {...handlers}
        className={cx(refsStyles, className)} />
      <MarkdownRefPopover interactivity={interactivity} />
    </>
  )
}

const OPEN_DELAY = 400
const CLOSE_DELAY = 150

function MarkdownRefPopover({ interactivity }: { interactivity: Interactivity }) {
  const rootContainer = useRootContainerRef()
  const previewId = interactivity.previewId
  const { opened, activeElement } = useAtom(interactivity.$active, (state) => ({
    opened: state.opened,
    activeElement: state.opened ? state.element : null,
  }), shallowEqual)

  const portalProps = useAtom(interactivity.$activeElement, (element) => ({
    target: element?.closest('dialog') ?? rootContainer.current ?? 'body',
  }), shallowEqual)

  useEffect(() => {
    if (!activeElement || !opened) {
      return
    }
    activeElement.setAttribute('aria-describedby', previewId)
    // Escape closes the preview only: overlays close on Escape on document.body (capture phase),
    // window listener in the capture phase runs before them
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        e.stopPropagation()
        interactivity.close()
      }
    }
    window.addEventListener('keydown', onKeyDown, { capture: true })
    return () => {
      activeElement.removeAttribute('aria-describedby')
      window.removeEventListener('keydown', onKeyDown, { capture: true })
    }
  }, [activeElement, opened, interactivity])

  const { close, clearTimer } = interactivity

  if (!activeElement) {
    return null
  }
  return (
    <Popover
      opened={opened}
      onClose={() => close()}
      position="bottom-start"
      offset={6}
      width={320}
      shadow="md"
      // Above dropdowns and panels that host Markdown (e.g. relationship popover)
      zIndex={token.var('zIndex.tooltip')}
      withRoles={false}
      trapFocus={false}
      returnFocus={false}
      transitionProps={{ duration: 100 }}
      // Inside the element details card (modal dialog in the top layer) the preview must be inside the dialog
      portalProps={portalProps}
    >
      <PopoverAnchor element={activeElement} />
      <PopoverDropdown
        id={previewId}
        role="tooltip"
        className={previewStyles}
        onMouseEnter={() => clearTimer()}
        onMouseLeave={() => close(CLOSE_DELAY)}
        // The preview is portalled, but React events bubble to the owners of this Markdown
        onClick={stopPropagation}
        onDoubleClick={stopPropagation}
        onPointerDown={stopPropagation}
        onMouseDown={stopPropagation}
      >
        <MarkdownRefPreviewCard interactivity={interactivity} />
      </PopoverDropdown>
    </Popover>
  )
}

/**
 * Anchors the popover to an element that is not a React child (refs are rendered from HTML)
 */
function PopoverAnchor({ element }: { element: HTMLElement }) {
  const { reference } = usePopoverContext()
  useLayoutEffect(() => {
    reference(element)
  }, [reference, element])
  return null
}

const previewStyles = css({
  maxWidth: '[calc(100vw - 32px)]',
  padding: '0',
  overflow: 'hidden',
})

const previewSectionStyles = css({
  paddingInline: '3.5',
  paddingBlock: '2',
})

/**
 * The head of the card, as the inspector shows an element: its mark, the title, and what it is below
 */
const previewHeadStyles = css({
  display: 'flex',
  alignItems: 'center',
  gap: '3',
})

/** The mark: the icon of an element, a square of its color with the first letter of its title, or the icon of a view */
const previewMarkStyles = css({
  flex: 'none',
  boxSize: '[32px]',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: 'sm',
  '& :where(svg, img)': {
    width: '100%',
    height: 'auto',
    maxHeight: '100%',
    pointerEvents: 'none',
  },
  '& img': {
    objectFit: 'contain',
  },
})

/** The icon of an element is drawn at 28px, as in the inspector */
const previewMarkIconStyles = css({
  padding: '[2px]',
})

/** Palette variables are set by `data-likec4-color` */
const previewMarkLetterStyles = css({
  fontWeight: 'semibold',
  background: '[var(--likec4-palette-fill)]',
  color: '[var(--likec4-palette-hiContrast)]',
})

const previewMarkViewStyles = css({
  padding: '[7px]',
  color: 'likec4.view',
  background: '[color-mix(in oklab, currentColor 18%, transparent)]',
})

const previewTitleStyles = css({
  margin: '0',
  textStyle: 'sectionTitle',
  overflowWrap: 'anywhere',
})

const previewCaptionStyles = css({
  textStyle: 'caption',
  color: 'text.dimmed',
  overflowWrap: 'anywhere',
})

const previewBodyStyles = css({
  marginTop: '3',
  color: 'text.dimmed',
  lineClamp: 3,
  '& :where(p:last-child)': {
    marginBottom: '0',
  },
})

const previewFactsStyles = css({
  display: 'grid',
  gridTemplateColumns: '[minmax(64px, auto) minmax(0, 1fr)]',
  alignItems: 'baseline',
  columnGap: '2',
  rowGap: '1',
  margin: '0',
  '& dt': {
    textStyle: 'caption',
    color: 'text.dimmed',
    truncate: true,
  },
  '& dd': {
    margin: '0',
    minWidth: '0',
    display: 'flex',
    flexWrap: 'wrap',
    gap: '1',
    textStyle: 'caption',
    color: 'text',
    overflowWrap: 'anywhere',
  },
})

const previewChipStyles = css({
  fontFamily: 'mono',
  paddingInline: '1.5',
  borderRadius: 'sm',
  border: 'subtle',
  background: 'surface.sunken',
  maxWidth: '100%',
  truncate: true,
})

const previewFooterStyles = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  gap: '2',
  borderTop: 'subtle',
  paddingBlock: '2.5',
})

type LinkRef = Extract<ResolvedMarkdownRef, { state: 'link' }>
type ElementRef = Extract<LinkRef, { kind: 'element' }>
type ViewRef = Extract<LinkRef, { kind: 'view' }>

/**
 * Content of the preview card of a ref (exported for tests)
 */
export function MarkdownRefPreviewCard({ interactivity }: { interactivity: Interactivity }) {
  const resolved = useAtom(interactivity.$active, s => s.resolved, deepEqual)
  if (!resolved) {
    return null
  }
  if (resolved.state === 'missing') {
    return (
      <p className={cx(previewSectionStyles, css({ textStyle: 'caption', margin: '0' }))}>
        {resolved.message}
      </p>
    )
  }
  return resolved.kind === 'element'
    ? <ElementRefPreview resolved={resolved} interactivity={interactivity} />
    : <ViewRefPreview resolved={resolved} interactivity={interactivity} />
}

const Button = styled('button', button, {
  defaultProps: {
    type: 'button',
    size: 'sm',
  },
})

/**
 * The preview of an element: what it is, its tags, and buttons to its view and its details
 */
function ElementRefPreview({ resolved, interactivity }: { resolved: ElementRef; interactivity: Interactivity }) {
  const { title, kind, technology, summary, tags } = resolved.preview
  // the technologies, one by one, as the inspector lists them
  const technologies = technology?.split(',').map(t => t.trim()).filter(Boolean) ?? []
  const caption = [kind, ...technologies].join(' · ')
  const defaultView = interactivity.canOpenView() ? resolved.preview.defaultView : null
  const mark = resolved.icon
    ? (
      <div className={cx(previewMarkStyles, previewMarkIconStyles)}>
        <IconRenderer element={{ id: resolved.fqn, title, icon: resolved.icon }} />
      </div>
    )
    : (
      <div
        className={cx(previewMarkStyles, previewMarkLetterStyles)}
        aria-hidden="true">
        {title.trim().charAt(0).toUpperCase()}
      </div>
    )

  return (
    <>
      <div className={previewSectionStyles} data-likec4-color={resolved.color}>
        <div className={previewHeadStyles}>
          {mark}
          <div className={css({ minWidth: '0' })}>
            <p className={previewTitleStyles}>{title}</p>
            {caption && <div className={previewCaptionStyles}>{caption}</div>}
          </div>
        </div>
        {summary.nonEmpty && <Markdown value={summary} fontSize="sm" textScale={0.9} className={previewBodyStyles} />}
      </div>
      {hasAtLeast(tags, 1) && (
        <dl className={cx(previewSectionStyles, previewFactsStyles)}>
          <dt title="Tags">Tags</dt>
          <dd>
            {tags.map(tag => <span key={tag} className={previewChipStyles}>#{tag}</span>)}
          </dd>
        </dl>
      )}

      <div className={cx(previewSectionStyles, previewFooterStyles)}>
        {defaultView && (
          <Button
            variant="outline"
            title="Open the view of this element"
            onClick={() => interactivity.openView(defaultView)}
          >
            <ViewIcon colored type="element" size={13} />
            Diagram
          </Button>
        )}
        <Button
          variant="accent"
          onClick={() => interactivity.openRef(resolved)}
        >
          Open details
          <IconArrowRight size={13} stroke={2} />
        </Button>
      </div>
    </>
  )
}

/**
 * The preview of a view: its type, its facts, and a button to open it
 */
function ViewRefPreview({ resolved, interactivity }: { resolved: ViewRef; interactivity: Interactivity }) {
  return (
    <PreviewLayout
      preview={resolved.preview}
      mark={
        <div className={cx(previewMarkStyles, previewMarkViewStyles)}>
          <ViewIcon type={resolved.viewType} colored size={18} />
        </div>
      }
      caption={resolved.preview.label}
      actions={
        <Button
          variant="accent"
          onClick={() => interactivity.openRef(resolved)}
        >
          Open view
          <IconArrowRight size={13} stroke={2} />
        </Button>
      }
    />
  )
}

/**
 * The card both previews share: the head, the description, the facts and the buttons
 */
function PreviewLayout({ preview, mark, caption, actions }: {
  preview: MarkdownRefPreview
  mark: ReactNode
  caption: string
  actions: ReactNode
}) {
  const { title, body, facts } = preview
  return (
    <>
      <div className={previewSectionStyles}>
        <div className={previewHeadStyles}>
          {mark}
          <div className={css({ minWidth: '0' })}>
            <p className={previewTitleStyles}>{title}</p>
            {caption && <div className={previewCaptionStyles}>{caption}</div>}
          </div>
        </div>
        {body.nonEmpty && <Markdown value={body} fontSize="sm" textScale={0.9} className={previewBodyStyles} />}
      </div>
      {facts.length > 0 && (
        <dl className={cx(previewSectionStyles, previewFactsStyles)}>
          {facts.map(fact => (
            <Fragment key={fact.label}>
              <dt title={fact.label}>{fact.label}</dt>
              <dd>
                {typeof fact.value === 'string'
                  ? fact.value
                  : fact.value.map(v => <span key={v} className={previewChipStyles}>{fact.tags ? `#${v}` : v}</span>)}
              </dd>
            </Fragment>
          ))}
        </dl>
      )}
      <div className={cx(previewSectionStyles, previewFooterStyles)}>
        {actions}
      </div>
    </>
  )
}

function stopPropagation(e: SyntheticEvent) {
  e.stopPropagation()
}
