import { Math as CesiumMath, type Viewer } from "cesium"
import { useEffect, useState } from "react"

/** Where the camera looks, in whole degrees clockwise from north. */
export function useHeading(viewer?: Viewer) {
  const [heading, setHeading] = useState(0)

  useEffect(
    () =>
      viewer?.scene.postRender.addEventListener(() =>
        setHeading(Math.round(CesiumMath.toDegrees(viewer.camera.heading)))
      ),
    [viewer]
  )

  return heading
}
