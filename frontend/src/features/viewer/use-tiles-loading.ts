import { Cesium3DTileset, type Viewer } from "cesium"
import { useEffect, useState } from "react"

const CHECK_INTERVAL_MS = 250

/** Whether the ground or a visible point cloud still waits for tiles. */
export function useTilesLoading(viewer?: Viewer) {
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!viewer) return
    const timer = window.setInterval(() => {
      if (!viewer.isDestroyed()) setLoading(isLoading(viewer))
    }, CHECK_INTERVAL_MS)
    return () => window.clearInterval(timer)
  }, [viewer])

  return loading
}

function isLoading({ scene: { globe, primitives } }: Viewer) {
  if (!globe.tilesLoaded) return true
  for (let index = 0; index < primitives.length; index++) {
    const primitive: unknown = primitives.get(index)
    if (
      primitive instanceof Cesium3DTileset &&
      primitive.show &&
      !primitive.tilesLoaded
    )
      return true
  }
  return false
}
