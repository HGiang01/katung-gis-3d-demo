import {
  ArcType,
  BlendOption,
  Color,
  GeometryInstance,
  Material,
  PointPrimitiveCollection,
  PolylineGeometry,
  PolylineMaterialAppearance,
  Primitive,
  ScreenSpaceEventHandler,
  ScreenSpaceEventType,
  type Cartesian3,
} from "cesium"
import { useEffect } from "react"
import { useCesium } from "resium"

const lineColor = Color.fromCssColorString("#27B4E9")

interface MeasureOverlayProps {
  active: boolean
  points: Cartesian3[]
  onPick: (point: Cartesian3) => void
}

/** Picks points in the scene and draws them on top of trees and houses. */
export function MeasureOverlay({
  active,
  points,
  onPick,
}: MeasureOverlayProps) {
  const { scene } = useCesium()

  useEffect(() => {
    if (!scene || !active) return
    const { canvas } = scene
    const clicks = new ScreenSpaceEventHandler(canvas)
    clicks.setInputAction(
      ({ position }: ScreenSpaceEventHandler.PositionedEvent) => {
        // undefined for the sky
        const point = scene.pickPosition(position)
        if (point) onPick(point.clone())
      },
      ScreenSpaceEventType.LEFT_CLICK
    )
    canvas.classList.add("cursor-crosshair")

    return () => {
      clicks.destroy()
      canvas.classList.remove("cursor-crosshair")
    }
  }, [scene, active, onPick])

  useEffect(() => {
    if (!scene || points.length === 0) return
    const drawn: (Primitive | PointPrimitiveCollection)[] = [
      createMarkers(points),
    ]
    // Cesium cannot draw a line without a length
    if (points.length === 2 && !points[0].equals(points[1]))
      drawn.unshift(createLine(points))
    drawn.forEach((primitive) => scene.primitives.add(primitive))

    return () => {
      // the scene is already gone when the whole viewer closes
      if (!scene.isDestroyed())
        drawn.forEach((primitive) => scene.primitives.remove(primitive))
    }
  }, [scene, points])

  return null
}

// Without the depth test the line stays visible, and clicks never land on it.
function createLine(positions: Cartesian3[]) {
  return new Primitive({
    asynchronous: false,
    allowPicking: false,
    geometryInstances: new GeometryInstance({
      geometry: new PolylineGeometry({
        positions,
        width: 6.5,
        arcType: ArcType.NONE,
        vertexFormat: PolylineMaterialAppearance.VERTEX_FORMAT,
      }),
    }),
    appearance: new PolylineMaterialAppearance({
      material: Material.fromType("PolylineOutline", {
        color: lineColor,
        outlineColor: Color.WHITE,
        outlineWidth: 4,
      }),
      renderState: { depthTest: { enabled: false } },
    }),
  })
}

function createMarkers(points: Cartesian3[]) {
  const markers = new PointPrimitiveCollection({
    blendOption: BlendOption.TRANSLUCENT,
  })
  for (const position of points)
    markers.add({
      position,
      pixelSize: 10,
      color: lineColor,
      outlineColor: Color.WHITE,
      outlineWidth: 2,
      disableDepthTestDistance: Number.POSITIVE_INFINITY,
    })
  return markers
}
