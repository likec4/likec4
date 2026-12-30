import { css } from '@likec4/styles/css'

export const stateAlert = css({
  position: 'absolute',
  top: '[0.75rem]',
  left: '[0.5rem]',
  userSelect: 'none',
  '& .mantine-Notification-description': {
    whiteSpace: 'pre-line',
  },
})

// globalStyle(`${stateAlert} .mantine-Notification-description`, {
//   whiteSpace: 'pre-line',
// })
