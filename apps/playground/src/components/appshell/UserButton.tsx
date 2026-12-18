import type { UserSession } from '$hooks/useUserSession'
import { useUserSession } from '$hooks/useUserSession'
import { styled } from '@likec4/styles/jsx'
import { Avatar, Loader, Menu, MenuDropdown, MenuItem, MenuTarget } from '@mantine/core'
import { IconBrandGithub } from '@tabler/icons-react'
import { useState } from 'react'
import { TextButton, TextLink } from './ui'

function CurrentUser({ session }: { session: UserSession }) {
  return (
    <Menu shadow="md" position="bottom-end">
      <MenuTarget>
        <TextButton type="button">
          <Avatar src={session.avatarUrl} size={18}>
            {session.login}
          </Avatar>
          @{session.login}
        </TextButton>
      </MenuTarget>
      <MenuDropdown>
        <MenuItem component="a" href={`/auth/forget-me?redirect_to=${window.location.pathname}`}>
          Sign out
        </MenuItem>
      </MenuDropdown>
    </Menu>
  )
}

export function UserButton() {
  const session = useUserSession()
  const [loading, setLoading] = useState(false)
  if (session) {
    return <CurrentUser session={session} />
  }
  return (
    <TextLink
      href="/auth/github"
      aria-label="Sign in with GitHub"
      aria-busy={loading}
      onClick={() => {
        setLoading(true)
        window.sessionStorage.setItem('location-before-auth', window.location.pathname)
      }}
    >
      {loading ? <Loader size={14} /> : <IconBrandGithub size={15} stroke={1.5} />}
      {/* narrow: the icon only */}
      <styled.span hideBelow="sm">Sign in</styled.span>
    </TextLink>
  )
}
