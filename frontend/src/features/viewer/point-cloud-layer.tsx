import { Cesium3DTileset as CesiumTileset, PointCloudShading } from "cesium"
import { Cesium3DTileset } from "resium"

import type { LayerDto } from "@/api/types"

interface PointCloudLayerProps {
  layer: LayerDto
  show: boolean
  onLoad?: () => void
  onError: (error: Error) => void
}

export function PointCloudLayer({
  layer,
  show,
  onLoad,
  onError,
}: PointCloudLayerProps) {
  return (
    <Cesium3DTileset
      url={layer.url}
      show={show}
      maximumScreenSpaceError={16}
      onReady={enablePointShading}
      onInitialTilesLoad={onLoad}
      onError={(error) =>
        onError(error instanceof Error ? error : new Error(String(error)))
      }
    />
  )
}

// resium has no prop for this
function enablePointShading(tileset: CesiumTileset) {
  tileset.pointCloudShading = new PointCloudShading({
    attenuation: true,
    eyeDomeLighting: true,
    // py3dtiles writes 10 times the point spacing as the error of a tile
    geometricErrorScale: 0.1,
    // finest tiles have an error of 0, so they need the spacing in metres
    baseResolution: 0.25,
  })
}
