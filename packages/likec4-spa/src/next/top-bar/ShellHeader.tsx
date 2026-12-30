import { styled } from '@likec4/styles/jsx'
import { hstack } from '@likec4/styles/patterns'
import { IconDownload, IconLayoutSidebar, IconLayoutSidebarRight, IconSearch } from '@tabler/icons-react'
import { ColorSchemeToggle } from '../../components/ColorSchemeToggle'
import { ExportMenu } from '../../components/view-page/ExportMenu'
import { ShareButton } from '../controls/ShareButton'
import { StartWalkthrough } from '../controls/StartWalkthrough'
import { hiddenWhenCovered } from '../layout/hidden-when-covered'
import { selectDockShell, selectTabSnapshot, useShellSelector, useTab, useTabSelector } from '../state/ctx'
import { selectInspector, selectIsComparing, selectIsWalkthrough, selectShownDoc } from '../state/tab.selectors'
import { useShellActions } from '../state/useShellActions'
import { ViewTabs } from '../tabs/ViewTabs'
import { IconButton, TextButton } from '../ui/buttons'
import { CompareBar } from './CompareBar'
import { DiffMenu } from './DiffMenu'
import { EditToggle } from './EditToggle'
import { LayoutDriftButton } from './LayoutDriftButton'
import { ProjectPicker } from './ProjectPicker'
import { ViewVariantMenu } from './ViewVariantMenu'
import { WalkthroughBar } from './WalkthroughBar'

/**
 * Top bar: groups of controls, each on its own panel.
 * Hidden while a layer covers the shell, comes back as the diagram does: after the layer has started to go
 */
const TopBar = styled('div', {
  base: {
    gridArea: 'top',
    display: 'flex',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    gap: '2',
    minWidth: '0',
    transitionProperty: 'opacity, visibility',
    transitionDuration: '[150ms]',
    transitionDelay: '[100ms]',
    ...hiddenWhenCovered,
  },
})

/** Panel of the top bar */
const TopBarStack = styled('div', {
  base: hstack.raw({
    flex: 'none',
    gap: '1',
    pointerEvents: 'auto',
  }),
})

const selectTabState = selectTabSnapshot(s => ({
  isWalkthrough: selectIsWalkthrough(s),
  isComparing: selectIsComparing(s),
  isDynamicView: s.context.view._type === 'dynamic',
  isInspectingView: selectInspector(s).subject.type === 'view',
  isDocShown: selectShownDoc(s) !== null,
}))

const selectDockPanelState = selectDockShell(d => ({
  leftOpened: d.left.open,
  rightOpened: d.right.mode !== 'closed',
}))

/**
 * Top bar: one row over the whole width, laid out on its own (not by the dock columns).
 * Left: views toggle and project; middle: tabs of open views; right: tools and the inspector toggle.
 */
export function ShellHeader() {
  const { leftOpened, rightOpened } = useShellSelector(selectDockPanelState)
  const trigger = useShellActions()
  const tab = useTab()
  // a walkthrough (a comparison of layouts) turns the tab bar into its controls
  const { isWalkthrough, isComparing, isDynamicView, isInspectingView, isDocShown } = useTabSelector(selectTabState)
  // over a doc the diagram is not in sight: its tools go
  const showDiagramTools = !isDocShown
  // the inspector of the view has the tools of a dynamic view: the top bar leaves them out meanwhile
  const showDynamicViewTools = showDiagramTools && isDynamicView && !(isInspectingView && rightOpened)

  return (
    <TopBar>
      <TopBarStack gap="1.5">
        <IconButton
          aria-label={`${leftOpened ? 'Hide' : 'Show'} ${isWalkthrough ? 'steps' : 'views'}`}
          {...leftOpened && { 'aria-pressed': 'true' }}
          onClick={() => tab.send({ type: 'leftDock.toggle' })}
        >
          <IconLayoutSidebar size={16} stroke={1.5} />
        </IconButton>
        <ProjectPicker />
      </TopBarStack>

      {isWalkthrough
        ? <WalkthroughBar />
        : isComparing
        ? <CompareBar />
        : <ViewTabs />}

      <TopBarStack>
        {showDynamicViewTools && (
          <>
            <StartWalkthrough placement="toolbar" />
            <ViewVariantMenu />
          </>
        )}
        <DiffMenu />
        {showDiagramTools && (
          <>
            <LayoutDriftButton />
            <EditToggle />
          </>
        )}
        <IconButton
          aria-label="Search"
          aria-keyshortcuts="Meta+K"
          title="Search (⌘K)"
          onClick={() => trigger.openSearch()}
        >
          <IconSearch size={16} stroke={1.5} />
        </IconButton>
        {/* narrow: no room for it, the system color scheme applies */}
        <styled.div display="contents" smDown={{ display: 'none' }}>
          <ColorSchemeToggle />
        </styled.div>
        <ShareButton />
        {showDiagramTools && (
          <ExportMenu
            position="bottom-end"
            target={
              // narrow: the icon only, the label stays for assistive technology
              <TextButton css={{ mdDown: { paddingInline: '0', aspectRatio: '1', justifyContent: 'center' } }}>
                <IconDownload size={16} stroke={1.5} />
                <styled.span mdDown={{ srOnly: true }}>Export</styled.span>
              </TextButton>
            }
          />
        )}
        <IconButton
          aria-label={rightOpened ? 'Hide inspector' : 'Show inspector'}
          {...rightOpened && { 'aria-pressed': 'true' }}
          onClick={() => tab.send({ type: 'inspector.toggle' })}
        >
          <IconLayoutSidebarRight size={16} stroke={1.5} />
        </IconButton>
      </TopBarStack>
    </TopBar>
  )
}
