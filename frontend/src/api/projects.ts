import type { ProjectDto } from "./types"

export async function fetchProject(slug: string): Promise<ProjectDto> {
  const response = await fetch(`/api/projects/${encodeURIComponent(slug)}`)
  if (!response.ok) throw new Error(`Project ${slug}: HTTP ${response.status}`)
  return response.json()
}
