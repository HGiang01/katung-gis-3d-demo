import { Rectangle, UrlTemplateImageryProvider } from "cesium"
import { useMemo } from "react"
import { ImageryLayer } from "resium"

import type { LayerDto, ProjectDto } from "@/api/types"

interface OrthoLayerProps {
  layer: LayerDto
  bounds: ProjectDto["bounds"]
  show: boolean
  alpha: number
}

export function OrthoLayer({ layer, bounds, show, alpha }: OrthoLayerProps) {
  // a new provider would make resium reload every image tile
  const provider = useMemo(
    () =>
      new UrlTemplateImageryProvider({
        url: layer.url,
        minimumLevel: layer.options.minZoom,
        maximumLevel: layer.options.maxZoom,
        rectangle: Rectangle.fromDegrees(...bounds),
      }),
    [layer, bounds]
  )

  return <ImageryLayer imageryProvider={provider} show={show} alpha={alpha} />
}
