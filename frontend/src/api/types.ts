export type LayerKind = "orthophoto" | "pointcloud" | "terrain"

export interface LayerDto {
  kind: LayerKind
  name: string
  url: string
  options: Record<string, number>
}

export interface ProjectDto {
  slug: string
  name: string
  /** west, south, east, north in degrees */
  bounds: [number, number, number, number]
  layers: LayerDto[]
}
