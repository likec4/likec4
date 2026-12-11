import type { MapAction } from './state'
import { nonNullable } from '@likec4/core'
import { createContext, useContext } from 'react'

export type MapDispatch = (action: MapAction) => void

const MapDispatchContext = createContext<MapDispatch | null>(null)

export const MapDispatchProvider = MapDispatchContext.Provider

export function useMapDispatch(): MapDispatch {
  return nonNullable(useContext(MapDispatchContext), 'No MapDispatchContext')
}
