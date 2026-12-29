import {
  Cesium3DTileset as CesiumTileset,
  PointCloudShading,
  type CustomShader,
} from "cesium"
import { useEffect, useState } from "react"
import { Cesium3DTileset } from "resium"

import type { LayerDto } from "@/api/types"

interface PointCloudLayerProps {
  layer: LayerDto
  show: boolean
  /** Replaces the photo colors of the points. */
  shader?: CustomShader
  onLoad?: () => void
  onError: (error: Error) => void
}

export function PointCloudLayer({
  layer,
  show,
  shader,
  onLoad,
  onError,
}: PointCloudLayerProps) {
  const [tileset, setTileset] = useState<CesiumTileset>()

  // resium drops prop changes made while it is still creating the tileset
  useEffect(() => {
    if (tileset) Object.assign(tileset, { show, customShader: shader })
  }, [tileset, show, shader])

  return (
    <Cesium3DTileset
      url={layer.url}
      show={show}
      customShader={shader}
      maximumScreenSpaceError={16}
      onReady={(newTileset) => {
        enablePointShading(newTileset)
        setTileset(newTileset)
      }}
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
