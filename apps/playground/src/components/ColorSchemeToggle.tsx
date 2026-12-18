import { useComputedColorScheme, useMantineColorScheme } from '@mantine/core'
import { IconMoonStars, IconSun } from '@tabler/icons-react'
import { IconButton } from './appshell/ui'

export function ColorSchemeToggle() {
  const { setColorScheme } = useMantineColorScheme()
  const computedColorScheme = useComputedColorScheme('light', { getInitialValueInEffect: true })

  return (
    <IconButton
      type="button"
      onClick={() => setColorScheme(computedColorScheme === 'light' ? 'dark' : 'light')}
      aria-label={computedColorScheme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
    >
      {computedColorScheme === 'light'
        ? <IconMoonStars size={16} stroke={1.5} />
        : <IconSun size={16} stroke={1.5} />}
    </IconButton>
  )
}
