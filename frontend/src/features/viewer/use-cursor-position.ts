import { Cartesian2, Cartographic, type Viewer } from "cesium"
import { useEffect, useState } from "react"

const UPDATE_INTERVAL_MS = 100

/** The place under the cursor, undefined outside the data. */
export function useCursorPosition(viewer?: Viewer) {
  const [position, setPosition] = useState<Cartographic>()

  useEffect(() => {
    if (!viewer) return
    const { scene, camera } = viewer
    const { canvas } = scene
    let cursor: Cartesian2 | undefined
    let timer: number | undefined

    const update = () => {
      timer = undefined
      const point = cursor && scene.pickPosition(cursor)
      setPosition(point && Cartographic.fromCartesian(point))
    }
    const scheduleUpdate = () => {
      timer ??= window.setTimeout(update, UPDATE_INTERVAL_MS)
    }
    const handleMove = (event: PointerEvent) => {
      cursor = new Cartesian2(event.offsetX, event.offsetY)
      scheduleUpdate()
    }
    const handleLeave = () => {
      cursor = undefined
      scheduleUpdate()
    }

    canvas.addEventListener("pointermove", handleMove)
    canvas.addEventListener("pointerleave", handleLeave)
    // zooming moves the ground under a cursor that stays still
    const stopWatchingCamera = camera.moveEnd.addEventListener(scheduleUpdate)

    return () => {
      window.clearTimeout(timer)
      canvas.removeEventListener("pointermove", handleMove)
      canvas.removeEventListener("pointerleave", handleLeave)
      stopWatchingCamera()
    }
  }, [viewer])

  return position
}
