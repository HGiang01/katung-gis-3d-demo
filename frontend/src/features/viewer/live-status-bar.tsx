import { Math as CesiumMath, type Viewer } from "cesium"

import { formatDegrees, formatMeters } from "./format"
import { StatusBar } from "./ui/status-bar"
import { useCursorPosition } from "./use-cursor-position"
import { useTilesLoading } from "./use-tiles-loading"

interface LiveStatusBarProps {
  viewer?: Viewer
  /** The first load, before the scene has any tiles to wait for. */
  sceneLoading: boolean
}

// Its own component, so moving the cursor does not render the whole page again.
export function LiveStatusBar({ viewer, sceneLoading }: LiveStatusBarProps) {
  const position = useCursorPosition(viewer)
  const tilesLoading = useTilesLoading(viewer)
  const toText = (radians: number) =>
    formatDegrees(CesiumMath.toDegrees(radians))

  return (
    <StatusBar
      longitude={position ? toText(position.longitude) : "—"}
      latitude={position ? toText(position.latitude) : "—"}
      height={position ? formatMeters(position.height) : "—"}
      loading={sceneLoading || tilesLoading}
    />
  )
}
