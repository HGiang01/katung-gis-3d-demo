export type ColorMode = "rgb" | "height"

export interface LayerSettings {
  orthoVisible: boolean
  /** 0 to 100 */
  orthoOpacity: number
  cloudVisible: boolean
  colorMode: ColorMode
}

export const defaultLayerSettings: LayerSettings = {
  orthoVisible: true,
  orthoOpacity: 100,
  cloudVisible: true,
  colorMode: "rgb",
}
