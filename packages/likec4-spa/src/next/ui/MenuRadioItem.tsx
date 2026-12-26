import { styled } from '@likec4/styles/jsx'
import { MenuItem } from '@mantine/core'
import { IconCheck } from '@tabler/icons-react'
import { menuRowClass } from '../../components/view-page/menu-styles'

/**
 * One of the choices of a menu, the current one checked: a label over a hint
 */
export function MenuRadioItem({ checked, label, hint, onClick, ...props }: {
  checked: boolean
  closeMenuOnClick?: boolean
  label: string
  hint?: string | undefined
  onClick: () => void
}) {
  return (
    <MenuItem
      role="menuitemradio"
      aria-checked={checked}
      className={menuRowClass}
      styles={{
        itemSection: {
          marginInlineEnd: 0,
          alignSelf: 'first baseline',
          height: 18,
        },
      }}
      leftSection={
        <styled.span display="inline-flex" width="[14px]" color="text.link">
          {checked && <IconCheck size={14} stroke={2.5} />}
        </styled.span>
      }
      onClick={onClick}
      {...props}
    >
      <styled.span display="flex" flexDirection="column" gap="0.5" minWidth="0">
        <styled.span fontWeight="medium">{label}</styled.span>
        {hint && <styled.span textStyle="caption" color="text.dimmed">{hint}</styled.span>}
      </styled.span>
    </MenuItem>
  )
}
