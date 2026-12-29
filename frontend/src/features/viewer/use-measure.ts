import type { Cartesian3 } from "cesium"
import { useCallback, useEffect, useState } from "react"

import { measure } from "./measure"

export function useMeasure() {
  const [active, setActive] = useState(false)
  const [points, setPoints] = useState<Cartesian3[]>([])

  const changeActive = useCallback((nextActive: boolean) => {
    setActive(nextActive)
    setPoints([])
  }, [])

  // a click after a finished measurement starts the next one
  const addPoint = useCallback((point: Cartesian3) => {
    setPoints((current) =>
      current.length === 2 ? [point] : [...current, point]
    )
  }, [])

  useEffect(() => {
    if (!active) return
    const cancel = (event: KeyboardEvent) => {
      if (event.key === "Escape") changeActive(false)
    }
    window.addEventListener("keydown", cancel)
    return () => window.removeEventListener("keydown", cancel)
  }, [active, changeActive])

  return {
    active,
    points,
    result: points.length === 2 ? measure(points[0], points[1]) : undefined,
    changeActive,
    addPoint,
    restart: () => setPoints([]),
  }
}
