import type { LikeC4Model } from '@likec4/core/model'
import type { DetailsSubject } from './subject'
import { cx } from '@likec4/styles/css'
import { Badge, Box, Text, UnstyledButton } from '@mantine/core'
import { IconChevronRight } from '@tabler/icons-react'
import { type ReactNode, type RefObject, Fragment, useLayoutEffect, useMemo, useRef } from 'react'
import { IconOrShapeRenderer } from '../../context/IconRenderer'
import { useDiagram } from '../../hooks/useDiagram'
import { useElementDetailsActorRef } from './actorContext'
import * as css from './TabPanelStructure.css'

type StructureElement = LikeC4Model.Element | LikeC4Model.DeploymentNode | LikeC4Model.DeployedInstance

type StructureRole = 'ancestor' | 'sibling' | 'current' | 'child'

type TabPanelStructureProps = {
  element: StructureElement
  /**
   * Scroll viewport around the panel, to keep the element visible after navigating from the panel
   */
  viewportRef?: RefObject<HTMLDivElement | null>
}

const MAX_SIBLINGS = 6

export function TabPanelStructure({
  element,
  viewportRef,
}: TabPanelStructureProps) {
  const diagram = useDiagram()
  const detailsActor = useElementDetailsActorRef()
  const { ancestors, siblings, hiddenSiblings, children } = useMemo(() => elementStructure(element), [element])
  const treeRef = useRef<HTMLDivElement>(null)
  const navigatedRef = useRef(false)

  // The clicked row is replaced, so the new element takes the focus and stays in view
  useLayoutEffect(() => {
    if (!navigatedRef.current) {
      return
    }
    navigatedRef.current = false
    const row = treeRef.current?.querySelector<HTMLElement>('[aria-current="true"]')
    const viewport = viewportRef?.current
    if (row && viewport) {
      const rowBottom = row.getBoundingClientRect().bottom - viewport.getBoundingClientRect().top + viewport.scrollTop
      viewport.scrollTo({ top: revealOffset(rowBottom, viewport.clientHeight) })
    }
    row?.focus({ preventScroll: true })
  }, [element, viewportRef])

  const navigate = (target: StructureElement) => {
    navigatedRef.current = true
    diagram.overlays().send({
      type: 'change.elementDetails',
      actorId: detailsActor.id,
      subject: detailsSubjectOf(target),
    })
  }

  const row = (item: StructureElement, role: StructureRole) => (
    <StructureRow key={item.id} element={item} role={role} onNavigate={navigate} />
  )

  const current = (
    <Fragment key={element.id}>
      {row(element, 'current')}
      <Box className={css.branch}>
        {children.length > 0
          ? children.map(child => row(child, 'child'))
          : <Text component="div" className={cx(css.rowClass, css.empty)}>No nested elements</Text>}
      </Box>
    </Fragment>
  )

  const [parent] = ancestors
  let content: ReactNode = current
  if (parent) {
    content = (
      <>
        {siblings.map(sibling => sibling.id === element.id ? current : row(sibling, 'sibling'))}
        {hiddenSiblings > 0 && (
          <UnstyledButton
            className={cx('group', css.rowClass, css.row)}
            data-role="sibling"
            onClick={() => navigate(parent)}>
            <Text component="div" className={cx(css.label, css.meta)}>
              {hiddenSiblings} more in {parent.title}
            </Text>
            <IconChevronRight size={14} className={css.chevron} />
          </UnstyledButton>
        )}
      </>
    )
  }
  for (const ancestor of ancestors) {
    content = (
      <Fragment key={ancestor.id}>
        {row(ancestor, 'ancestor')}
        <Box className={css.branch}>{content}</Box>
      </Fragment>
    )
  }

  return <Box ref={treeRef} className={css.tree}>{content}</Box>
}

function StructureRow({
  element,
  role,
  onNavigate,
}: {
  element: StructureElement
  role: StructureRole
  onNavigate: (element: StructureElement) => void
}) {
  const isCurrent = role === 'current'
  const nested = 'children' in element ? element.children().size : 0
  const meta = [element.kind, element.technology].filter(Boolean).join(' · ')

  return (
    <UnstyledButton
      className={cx('group', css.rowClass, css.row)}
      data-role={role}
      data-likec4-color={element.color}
      {...isCurrent
        ? { component: 'div', 'aria-current': 'true', tabIndex: -1 }
        : { onClick: () => onNavigate(element) }}>
      <IconOrShapeRenderer
        element={{
          id: element.id,
          title: element.title,
          shape: element.shape,
          icon: element.icon,
        }}
        className={css.icon}
      />
      <Box className={css.label}>
        <Text component="div" className={css.title}>{element.title}</Text>
        {meta && <Text component="div" className={css.meta}>{meta}</Text>}
      </Box>
      {nested > 0 && (
        <Badge size="xs" variant="light" color="gray" radius="sm">
          {nested} nested
        </Badge>
      )}
      <IconChevronRight size={14} className={css.chevron} />
    </UnstyledButton>
  )
}

/**
 * Scroll offset that shows the structure from the top, or just enough to reveal a row that ends below the viewport.
 */
export function revealOffset(rowBottom: number, viewportHeight: number): number {
  return Math.max(0, Math.ceil(rowBottom - viewportHeight))
}

/**
 * Ancestors (closest first), siblings and children of the element.
 * When the parent has more than {@link MAX_SIBLINGS} children, only the element is listed and the rest are counted.
 */
export function elementStructure(element: StructureElement) {
  const ancestors: StructureElement[] = [...element.ancestors()]
  const children: StructureElement[] = 'children' in element ? [...element.children()] : []
  const allSiblings: StructureElement[] = element.parent ? [...element.parent.children()] : [element]
  const siblings = allSiblings.length > MAX_SIBLINGS ? [element] : allSiblings
  return {
    ancestors,
    siblings,
    hiddenSiblings: allSiblings.length - siblings.length,
    children,
  }
}

function detailsSubjectOf(element: StructureElement): DetailsSubject {
  return 'isInstance' in element
    ? { type: 'deployment', deployment: element.id }
    : { type: 'element', element: element.id }
}
