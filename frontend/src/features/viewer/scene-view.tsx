import "cesium/Build/Cesium/Widgets/widgets.css"

import {
  BoundingSphere,
  CesiumTerrainProvider,
  Color,
  Ellipsoid,
  HeadingPitchRange,
  Math as CesiumMath,
  Rectangle,
  type Viewer as CesiumViewer,
} from "cesium"
import { useEffect, useMemo, useRef, useState } from "react"
import { Globe, useCesium, Viewer, type CesiumComponentRef } from "resium"

import type { LayerKind, ProjectDto } from "@/api/types"
import { Alert, AlertTitle } from "@/components/ui/alert"

import { OrthoLayer } from "./ortho-layer"
import { PointCloudLayer } from "./point-cloud-layer"

interface SceneViewProps {
  project: ProjectDto
  onReady?: (viewer: CesiumViewer) => void
  onLoadingChange?: (loading: boolean) => void
}

export function SceneView({
  project,
  onReady,
  onLoadingChange,
}: SceneViewProps) {
  const viewerRef = useRef<CesiumComponentRef<CesiumViewer>>(null)
  const [groundLoaded, setGroundLoaded] = useState(false)
  const [pointsLoaded, setPointsLoaded] = useState(false)
  const [error, setError] = useState<string>()

  const findLayer = (kind: LayerKind) =>
    project.layers.find((layer) => layer.kind === kind)
  const terrain = findLayer("terrain")
  const orthophoto = findLayer("orthophoto")
  const pointCloud = findLayer("pointcloud")

  const limits = useMemo(
    () => Rectangle.fromDegrees(...project.bounds),
    [project]
  )
  const terrainProvider = useMemo(
    () => terrain && CesiumTerrainProvider.fromUrl(terrain.url),
    [terrain]
  )

  useEffect(() => {
    terrainProvider?.catch(() => setError("Không tải được địa hình."))
  }, [terrainProvider])

  const handleGroundProgress = (pendingTiles: number) => {
    // Cesium first loads a flat globe, which must not count as loaded
    const provider = viewerRef.current?.cesiumElement?.terrainProvider
    if (pendingTiles === 0 && provider instanceof CesiumTerrainProvider)
      setGroundLoaded(true)
  }

  const loading = !error && !(groundLoaded && (pointsLoaded || !pointCloud))

  useEffect(() => onLoadingChange?.(loading), [loading, onLoadingChange])

  return (
    <div className="relative h-full" aria-busy={loading}>
      <Viewer
        ref={viewerRef}
        full
        baseLayer={false}
        terrainProvider={terrainProvider}
        animation={false}
        baseLayerPicker={false}
        fullscreenButton={false}
        geocoder={false}
        homeButton={false}
        infoBox={false}
        navigationHelpButton={false}
        sceneModePicker={false}
        selectionIndicator={false}
        timeline={false}
      >
        <InitialView
          limits={limits}
          groundHeight={pointCloud?.options.minHeight ?? 0}
          onReady={onReady}
        />
        <Globe
          cartographicLimitRectangle={limits}
          depthTestAgainstTerrain
          baseColor={Color.DIMGRAY}
          onTileLoadProgress={handleGroundProgress}
        />
        {orthophoto && (
          <OrthoLayer
            layer={orthophoto}
            bounds={project.bounds}
            show
            alpha={1}
          />
        )}
        {pointCloud && (
          <PointCloudLayer
            layer={pointCloud}
            show
            onLoad={() => setPointsLoaded(true)}
            onError={() => setError("Không tải được point cloud.")}
          />
        )}
      </Viewer>

      {error && (
        <Alert
          variant="destructive"
          className="absolute top-4 left-1/2 w-fit -translate-x-1/2"
        >
          <AlertTitle>{error}</AlertTitle>
        </Alert>
      )}
    </div>
  )
}

interface InitialViewProps {
  limits: Rectangle
  groundHeight: number
  onReady?: (viewer: CesiumViewer) => void
}

// a child of Viewer, because the viewer does not exist yet in effects of SceneView
function InitialView({ limits, groundHeight, onReady }: InitialViewProps) {
  const { viewer } = useCesium()

  useEffect(() => {
    if (!viewer) return

    viewer.camera.flyToBoundingSphere(
      BoundingSphere.fromRectangle3D(limits, Ellipsoid.WGS84, groundHeight),
      {
        duration: 0,
        // a range of 0 lets Cesium choose the distance that shows the whole area
        offset: new HeadingPitchRange(0, CesiumMath.toRadians(-45), 0),
      }
    )
    onReady?.(viewer)
  }, [viewer, limits, groundHeight, onReady])

  return null
}
