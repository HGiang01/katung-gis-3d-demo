import {
  Cartesian2,
  Cartesian3,
  Color,
  CustomShader,
  Ellipsoid,
  UniformType,
} from "cesium"

/** From lowest to highest, as in the reference design. */
export const heightColors = [
  "#2B5C8F",
  "#2A9D8F",
  "#52B788",
  "#A7C957",
  "#E9C46A",
  "#F4A261",
  "#E76F51",
  "#C1121F",
]

/**
 * Colors points by their height above the ellipsoid at the center. Ignoring the
 * curve of the earth is under 2 m off here, which only matters for measuring.
 */
export function createHeightShader(
  center: Cartesian3,
  minHeight: number,
  maxHeight: number
) {
  const glslColors = heightColors.map((color) => {
    const { red, green, blue } = Color.fromCssColorString(color)
    return `vec3(${[red, green, blue].map((part) => part.toFixed(4))})`
  })

  return new CustomShader({
    uniforms: {
      u_center: { type: UniformType.VEC3, value: center },
      u_up: {
        type: UniformType.VEC3,
        value: Ellipsoid.WGS84.geodeticSurfaceNormal(center, new Cartesian3()),
      },
      u_centerHeight: {
        type: UniformType.FLOAT,
        value: Ellipsoid.WGS84.cartesianToCartographic(center).height,
      },
      u_heightRange: {
        type: UniformType.VEC2,
        value: new Cartesian2(minHeight, maxHeight),
      },
    },
    fragmentShaderText: `
      const vec3 COLORS[${glslColors.length}] = vec3[](${glslColors});

      void fragmentMain(FragmentInput fsInput, inout czm_modelMaterial material) {
        float height = u_centerHeight
          + dot(fsInput.attributes.positionWC - u_center, u_up);
        float share = (height - u_heightRange.x) / (u_heightRange.y - u_heightRange.x);
        int step = int(clamp(share, 0.0, 0.999) * ${glslColors.length}.0);
        // Cesium expects linear colors, without this points are paler than the legend
        material.diffuse = czm_srgbToLinear(COLORS[step]);
      }
    `,
  })
}
