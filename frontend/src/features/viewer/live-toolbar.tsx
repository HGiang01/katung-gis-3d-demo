import type { Viewer } from "cesium"
import type { ComponentProps } from "react"

import type { ProjectDto } from "@/api/types"

import { faceNorth, showProject, zoom } from "./camera"
import { Toolbar } from "./ui/toolbar"
import { useHeading } from "./use-heading"

interface LiveToolbarProps extends Pick<
  ComponentProps<typeof Toolbar>,
  "measureButtonRef" | "measuring" | "onMeasuringChange"
> {
  viewer?: Viewer
  project: ProjectDto
}

// Its own component, so turning the view does not render the whole page again.
export function LiveToolbar({ viewer, project, ...measure }: LiveToolbarProps) {
  const heading = useHeading(viewer)

  return (
    <Toolbar
      {...measure}
      heading={heading}
      onResetView={() => viewer && showProject(viewer, project, 1)}
      onZoomIn={() => viewer && zoom(viewer, 0.6)}
      onZoomOut={() => viewer && zoom(viewer, 1 / 0.6)}
      onFaceNorth={() => viewer && faceNorth(viewer)}
    />
  )
}
