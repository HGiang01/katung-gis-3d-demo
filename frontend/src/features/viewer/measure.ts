import { Cartesian3, Matrix4, Transforms } from "cesium"

export interface Measurement {
  straight: number
  horizontal: number
  /** Negative when the end is lower than the start. */
  heightDiff: number
}

export function measure(start: Cartesian3, end: Cartesian3): Measurement {
  // east, north and up at the midpoint, so the curve of the earth cancels out
  const midpoint = Cartesian3.midpoint(start, end, new Cartesian3())
  const { x, y, z } = Matrix4.multiplyByPointAsVector(
    Matrix4.inverseTransformation(
      Transforms.eastNorthUpToFixedFrame(midpoint),
      new Matrix4()
    ),
    Cartesian3.subtract(end, start, new Cartesian3()),
    new Cartesian3()
  )

  return {
    straight: Cartesian3.distance(start, end),
    horizontal: Math.hypot(x, y),
    heightDiff: z,
  }
}
