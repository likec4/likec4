import { createFileRoute, redirect } from '@tanstack/react-router'
import { tryNext } from 'likec4:app-config'
import { isRpcAvailable } from 'likec4:rpc'
import { ViewEditor } from '../../pages/ViewEditor'
import { ViewReact } from '../../pages/ViewReact'

export const Route = createFileRoute('/project/$projectId/view/$viewId/')({
  // The next version shows the view in the shell: links to this page come from the text exports
  // ("Back to diagram") and from outside. The search stays, it has the tab of the shell
  beforeLoad: ({ params }) => {
    if (tryNext) {
      throw redirect({
        to: '/project/$projectId/next/$viewId/',
        params,
        search: true,
        replace: true,
      })
    }
  },
  component: isRpcAvailable ? ViewEditor : ViewReact,
})
