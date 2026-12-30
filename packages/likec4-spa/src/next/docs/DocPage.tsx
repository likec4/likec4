import type { OpenDoc } from '../state/tab.state'
import { MarkdownWithRefs } from '@likec4/diagram'
import { ErrorBoundary } from '@likec4/diagram/custom'
import { styled, Txt } from '@likec4/styles/jsx'
import { useStore } from '@nanostores/react'
import { useRouter } from '@tanstack/react-router'
import { loadDocsContent } from 'likec4:docs-content'
import { type MouseEvent, Suspense, use, useMemo } from 'react'
import { useLikeC4ProjectContext } from '../../context/safeCtx'
import { useTab } from '../state/ctx'
import { docSearch, useNavigateToDoc } from '../state/navigation'
import { useEscape } from '../state/useEscape'
import { linkedDoc, withDocHrefs } from './doc-links'
import { useDocRefActions } from './useDocRefActions'

/** Plain page behind a doc and the docks beside it: the diagram and its dots are under it */
export const DocBackdrop = styled('div', {
  base: {
    layerStyle: 'surface.canvas',
    position: 'absolute',
    inset: '0',
  },
})

/** In the center of the shell, over the tools of the diagram: it scrolls, its text is a column in the middle */
const Page = styled('section', {
  base: {
    gridArea: 'center',
    minWidth: '0',
    minHeight: '0',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    pointerEvents: 'auto',
    paddingInline: '8',
    paddingTop: '6',
    paddingBottom: '16',
  },
})

/**
 * The text of a page, under the 26px title of a page: 16px, about 75 characters a line,
 * headings of 26 (the title of the doc itself), 22, 20 and 18px
 */
const Text = styled('div', {
  base: {
    fontSize: 'lg',
    maxWidth: '[68ch]',
    marginInline: 'auto',
    '--md-line-height': '1.55',
    '--md-h1': '1.625',
    '--md-h2': '1.375',
    '--md-h3': '1.25',
    '--md-h4': '1.125',
    '--md-h5': '1',
    '--md-h6': '1',
  },
})

/**
 * A doc of the project in place of the diagram, between the docks (see `OpenDoc`). Escape closes it.
 * Its text is loaded when it is opened.
 */
export function DocPage({ doc }: { doc: OpenDoc }) {
  const tab = useTab()
  useEscape(true, () => tab.send({ type: 'doc.close' }), 'doc')
  // As a click on the empty canvas: the inspector that floats over the text goes.
  // Not a click on a link, and not the end of a selection
  const onClick = (event: MouseEvent<HTMLElement>) => {
    const onControl = event.target instanceof Element && event.target.closest('a, button') !== null
    if (!onControl && (window.getSelection()?.isCollapsed ?? true)) {
      tab.send({ type: 'inspector.dismiss' })
    }
  }
  return (
    // focusable, so the keyboard scrolls it
    <Page aria-label={doc.title} tabIndex={0} onClick={onClick}>
      <Text>
        <Txt caption marginBottom="3" overflowWrap="anywhere">{doc.id}</Txt>
        <ErrorBoundary onReset={() => tab.send({ type: 'doc.close' })}>
          <Suspense>
            <DocText doc={doc} />
          </Suspense>
        </ErrorBoundary>
      </Text>
    </Page>
  )
}

function DocText({ doc: { id, title } }: { doc: OpenDoc }) {
  const { projectId } = useLikeC4ProjectContext()
  const { loadDoc } = use(loadDocsContent(projectId))
  const { $doc } = use(loadDoc(id))
  const doc = useStore($doc)
  const refActions = useDocRefActions()
  const navigateToDoc = useNavigateToDoc()
  const router = useRouter()
  const html = doc?.html
  const value = useMemo(() =>
    html
      ? {
        html: withDocHrefs(html, linked => {
          const { publicHref } = router.buildLocation({
            from: '/project/$projectId/next/$viewId',
            to: './',
            search: docSearch(linked),
          })
          return router.history.createHref(publicHref)
        }),
      }
      : null, [html, router])

  if (!doc) {
    return <styled.p textStyle="body" color="text.dimmed">This doc is not in the project.</styled.p>
  }

  const onClick = (event: MouseEvent<HTMLElement>) => {
    const link = event.target instanceof Element ? event.target.closest('a') : null
    const isPlainClick = event.button === 0 && !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
    if (!link || !isPlainClick) {
      return
    }
    const linked = linkedDoc(link)
    const href = link.getAttribute('href')
    // `switch (true)` does not narrow these
    if (linked) {
      event.preventDefault()
      navigateToDoc(linked)
    } else if (href?.startsWith('#')) {
      // a footnote. Not by the URL: with the hash history that is the page.
      // Sanitizing puts the prefix before each id, but not in the links
      event.preventDefault()
      event.currentTarget.querySelector(`#user-content-${CSS.escape(href.slice(1))}`)?.scrollIntoView({
        block: 'center',
      })
    }
  }
  return (
    <>
      {!doc.startsWithTitle && (
        <styled.h1 margin="0" marginBottom="4" textStyle="pageTitle" color="text.display">{title}</styled.h1>
      )}
      {value
        ? <MarkdownWithRefs value={value} refActions={refActions} onClick={onClick} />
        : <styled.p textStyle="body" color="text.dimmed">This doc is empty.</styled.p>}
    </>
  )
}
