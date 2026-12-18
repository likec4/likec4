import type { PlaygroundProblem } from '$state/playground-machine'
import { usePlayground, usePlaygroundContext } from '$hooks/usePlayground'
import { $editorCursor } from '$state/editorCursor'
import { styled } from '@likec4/styles/jsx'
import { unstyledButton } from '@likec4/styles/patterns'
import { token } from '@likec4/styles/tokens'
import { useStore } from '@nanostores/react'
import { IconCheck, IconChevronUp } from '@tabler/icons-react'
import { deepEqual } from 'fast-equals'
import { unique } from 'remeda'

export function usePlaygroundProblems(): ReadonlyArray<PlaygroundProblem> {
  return usePlaygroundContext(s => s.problems, deepEqual)
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`
}

/** "1 problem in tutorial.c4", "3 problems in 2 files" */
export function problemsSummary(problems: ReadonlyArray<PlaygroundProblem>): string {
  const files = unique(problems.map(p => p.filename))
  const where = files.length === 1 ? files[0] : plural(files.length, 'file', 'files')
  return `${plural(problems.length, 'problem', 'problems')} in ${where}`
}

/** `tutorial.c4:42:17` */
function position(problem: PlaygroundProblem): string {
  const { start } = problem.location.range
  return `${problem.filename}:${start.line + 1}:${start.character + 1}`
}

/**
 * Footer of the editor: the problems of the playground (a click lists them above) and the caret position.
 * A problem in the list shows its place in the editor.
 */
export function EditorFooter({ problemsOpen, onProblemsOpenChange }: {
  problemsOpen: boolean
  onProblemsOpenChange: (open: boolean) => void
}) {
  const playground = usePlayground()
  const problems = usePlaygroundProblems()
  const cursor = useStore($editorCursor)
  const hasProblems = problems.length > 0
  const listShown = problemsOpen && hasProblems

  return (
    <>
      {listShown && (
        <ProblemsList id="likec4-playground-problems" aria-label="Problems">
          {problems.map(problem => (
            <ProblemRow
              key={`${position(problem)} ${problem.message}`}
              type="button"
              onClick={() => playground.revealLocation(problem.location)}
            >
              <Dot aria-hidden />
              <styled.span display="flex" flexDirection="column" gap="0.5" minWidth="0">
                <styled.span color="text" overflowWrap="anywhere">{problem.message}</styled.span>
                <styled.span color="text.dimmed" fontFamily="mono">{position(problem)}</styled.span>
              </styled.span>
            </ProblemRow>
          ))}
        </ProblemsList>
      )}
      <Footer>
        {hasProblems
          ? (
            <ProblemsToggle
              type="button"
              aria-expanded={listShown}
              aria-controls="likec4-playground-problems"
              onClick={() => onProblemsOpenChange(!problemsOpen)}
            >
              <Dot aria-hidden />
              {plural(problems.length, 'problem', 'problems')}
              <IconChevronUp
                size={12}
                stroke={2}
                aria-hidden
                style={{ opacity: 0.6, rotate: listShown ? '180deg' : undefined }}
              />
            </ProblemsToggle>
          )
          : (
            <styled.span display="inline-flex" alignItems="center" gap="1.5">
              <IconCheck
                size={13}
                stroke={2}
                aria-hidden
                style={{ color: token.var('colors.status.success.light.text') }} />
              No problems
            </styled.span>
          )}
        <styled.span flex="1" />
        {cursor && (
          <styled.span fontVariantNumeric="tabular-nums">
            Ln {cursor.line}, Col {cursor.column}
          </styled.span>
        )}
        <span>LikeC4</span>
      </Footer>
    </>
  )
}

/**
 * Over the diagram, while the model has problems: the diagram leaves out what they break.
 * A click lists them in the editor.
 */
export function ProblemsBanner({ onShow }: { onShow: () => void }) {
  const problems = usePlaygroundProblems()
  if (problems.length === 0) {
    return null
  }
  return (
    <Banner role="status">
      <BannerButton type="button" onClick={onShow}>
        <Dot aria-hidden />
        {problemsSummary(problems)}
        <styled.span color="text.dimmed">· the diagram may be incomplete</styled.span>
      </BannerButton>
    </Banner>
  )
}

const Dot = styled('span', {
  base: {
    flex: 'none',
    width: '[7px]',
    height: '[7px]',
    borderRadius: 'pill',
    backgroundColor: 'status.danger.filled',
  },
})

const Footer = styled('div', {
  base: {
    flex: 'none',
    display: 'flex',
    alignItems: 'center',
    gap: '3',
    height: '[30px]',
    paddingInline: '3',
    borderTop: 'subtle',
    fontSize: 'xs',
    color: 'text.dimmed',
    whiteSpace: 'nowrap',
  },
})

const ProblemsToggle = styled('button', {
  base: unstyledButton.raw({
    layerStyle: 'button.default',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '1.5',
    height: '[22px]',
    paddingInline: '1.5',
    marginInlineStart: '-1.5',
    borderRadius: 'sm',
    fontSize: 'xs',
    color: 'text',
  }),
})

const ProblemsList = styled('div', {
  base: {
    flex: 'none',
    maxHeight: '[40%]',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
    display: 'flex',
    flexDirection: 'column',
    padding: '1.5',
    borderTop: 'subtle',
  },
})

const ProblemRow = styled('button', {
  base: unstyledButton.raw({
    layerStyle: 'button.default',
    display: 'flex',
    alignItems: 'baseline',
    gap: '2',
    width: 'full',
    paddingBlock: '1.5',
    paddingInline: '2',
    borderRadius: 'sm',
    fontSize: 'xs',
    lineHeight: 'md',
    textAlign: 'start',
    '& > span:first-child': {
      // the dot on the first line
      translate: '[0 -1px]',
    },
  }),
})

/** At the bottom of the diagram, in the middle: the zoom buttons are on the left */
const Banner = styled('div', {
  base: {
    position: 'absolute',
    zIndex: '[1]',
    left: '[50%]',
    bottom: '4',
    translate: '[-50% 0]',
    maxWidth: '[calc(100% - 160px)]',
  },
})

const BannerButton = styled('button', {
  base: unstyledButton.raw({
    layerStyle: 'surface.panel',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '2',
    maxWidth: 'full',
    height: '[30px]',
    paddingInline: '3',
    borderRadius: 'pill',
    fontSize: 'xs',
    color: 'text',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    _hover: { borderColor: 'border.default' },
  }),
})
