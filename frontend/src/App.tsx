import type { Viewer } from "cesium"
import { useEffect, useState } from "react"

import type { ProjectDto } from "@/api/types"
import { SceneView } from "@/features/viewer"

export function App() {
  const [project, setProject] = useState<ProjectDto>()
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    // shortcut: fixed pilot project, read it from the backend when that exists
    fetch("/dev-project.json")
      .then((response) => {
        if (!response.ok) throw new Error(response.statusText)
        return response.json()
      })
      .then(setProject)
      .catch(() => setFailed(true))
  }, [])

  return (
    <main className="h-svh">
      {failed && (
        <p role="alert" className="p-4 text-sm">
          Không tải được thông tin dự án.
        </p>
      )}
      {project && <SceneView project={project} onReady={exposeViewer} />}
    </main>
  )
}

// lets the pilot measurements reach the scene; never part of a production build
function exposeViewer(viewer: Viewer) {
  if (import.meta.env.DEV) Object.assign(window, { viewer })
}

export default App
