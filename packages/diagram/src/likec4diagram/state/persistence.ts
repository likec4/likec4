import type { EnabledFeatures, TogglableFeature } from '../../context/DiagramFeatures'
import { isBoolean } from 'remeda'

type PersistedToggledFeatures = Partial<Pick<EnabledFeatures, `enable${TogglableFeature}`>>

const key = `likec4:diagram:toggledFeatures`

/**
 * Picks only togglable features with boolean values
 * (ignores unknown keys, e.g. persisted by previous versions)
 */
function pickTogglable(value: unknown): PersistedToggledFeatures {
  if (typeof value !== 'object' || value === null || !('enableReadOnly' in value)) {
    return {}
  }
  return isBoolean(value.enableReadOnly) ? { enableReadOnly: value.enableReadOnly } : {}
}

export const DiagramToggledFeaturesPersistence = {
  read(): PersistedToggledFeatures | null {
    try {
      let fromStorage = sessionStorage.getItem(key)
      if (fromStorage) {
        return pickTogglable(JSON.parse(fromStorage))
      }
      return null
    } catch (e) {
      if (import.meta.env.MODE !== 'test') {
        console.error(`Error reading fromStorage ${key}:`, e)
      }

      return null
    }
  },
  write<F extends PersistedToggledFeatures>(toggledFeatures: F): F {
    try {
      sessionStorage.setItem(key, JSON.stringify(pickTogglable(toggledFeatures)))
    } catch (e) {
      if (import.meta.env.MODE !== 'test') {
        console.error(`Error writing toStorage ${key}:`, e)
      }
    }
    return toggledFeatures
  },
}

const walkthroughPanelWidthKey = `likec4:diagram:walkthroughPanelWidth`

/**
 * Width of the walkthrough outline panel picked by the user, kept between walkthroughs and sessions.
 * Clamping to the current canvas is left to the caller.
 */
export const WalkthroughPanelWidthPersistence = {
  read(): number | null {
    try {
      // localStorage is not available in SSR
      if (typeof localStorage === 'undefined') {
        return null
      }
      const width = Number(localStorage.getItem(walkthroughPanelWidthKey) ?? NaN)
      return Number.isFinite(width) && width > 0 ? width : null
    } catch (e) {
      if (import.meta.env.MODE !== 'test') {
        console.error(`Error reading fromStorage ${walkthroughPanelWidthKey}:`, e)
      }
      return null
    }
  },
  write(width: number): void {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(walkthroughPanelWidthKey, String(width))
      }
    } catch (e) {
      if (import.meta.env.MODE !== 'test') {
        console.error(`Error writing toStorage ${walkthroughPanelWidthKey}:`, e)
      }
    }
  },
}
