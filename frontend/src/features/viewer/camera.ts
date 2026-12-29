import {
  BoundingSphere,
  Cartesian2,
  Cartesian3,
  Ellipsoid,
  HeadingPitchRange,
  Math as CesiumMath,
  Rectangle,
  type Viewer,
} from "cesium"

import type { ProjectDto } from "@/api/types"

/** Shows the whole project from the south; a duration of 0 seconds jumps there. */
export function showProject(
  { camera }: Viewer,
  project: ProjectDto,
  duration: number
) {
  const pointCloud = project.layers.find((layer) => layer.kind === "pointcloud")
  camera.flyToBoundingSphere(
    BoundingSphere.fromRectangle3D(
      Rectangle.fromDegrees(...project.bounds),
      Ellipsoid.WGS84,
      pointCloud?.options.minHeight ?? 0
    ),
    {
      duration,
      // a range of 0 lets Cesium choose the distance that shows the whole area
      offset: new HeadingPitchRange(0, CesiumMath.toRadians(-45), 0),
    }
  )
}

/** Moves to `scale` times the distance to the ground in the middle of the view. */
export function zoom({ camera, scene }: Viewer, scale: number) {
  // quick clicks add up instead of restarting an unfinished zoom
  camera.completeFlight()

  const { clientWidth, clientHeight } = scene.canvas
  const ray = camera.getPickRay(
    new Cartesian2(clientWidth / 2, clientHeight / 2)
  )
  const ground = ray && scene.globe.pick(ray, scene)
  const distance = ground
    ? Cartesian3.distance(camera.positionWC, ground)
    : camera.positionCartographic.height

  camera.flyTo({
    destination: Cartesian3.add(
      camera.positionWC,
      Cartesian3.multiplyByScalar(
        camera.directionWC,
        distance * (1 - scale),
        new Cartesian3()
      ),
      new Cartesian3()
    ),
    orientation: { direction: camera.directionWC, up: camera.upWC },
    duration: 0.3,
  })
}

/** Turns on the spot, without moving. */
export function faceNorth({ camera }: Viewer) {
  camera.completeFlight()
  camera.flyTo({
    destination: camera.positionWC.clone(),
    orientation: { heading: 0, pitch: camera.pitch, roll: 0 },
    duration: 0.5,
  })
}
