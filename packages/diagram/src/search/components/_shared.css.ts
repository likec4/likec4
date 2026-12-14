import { css } from '@likec4/styles/css'
import { emptyBox } from '@likec4/styles/recipes'

export const focusable = 'likec4-focusable'

export const emptyBoX = emptyBox({ fullsize: true })

export const virtualList = css({
  position: 'relative',
  width: '100%',
})

export const virtualRow = css({
  position: 'absolute',
  top: '0',
  left: '0',
  width: '100%',
  paddingBottom: '2',
})
