import type { Viewer } from "cesium"
import { useEffect, useState } from "react"

import type { ProjectDto } from "@/api/types"
import {
  defaultLayerSettings,
  LayerPanel,
  SceneView,
  StatusBar,
  Toolbar,
} from "@/features/viewer"

export function App() {
  const [project, setProject] = useState<ProjectDto>()
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [settings, setSettings] = useState(defaultLayerSettings)
  const [measuring, setMeasuring] = useState(false)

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
    <main className="relative h-svh overflow-hidden">
      {failed && (
        <p role="alert" className="p-4 text-sm">
          Không tải được thông tin dự án.
        </p>
      )}
      {project && (
        <>
          <SceneView
            project={project}
            onReady={exposeViewer}
            onLoadingChange={setLoading}
          />
          {/* shortcut: the controls do not change the scene yet, connect them in tasks 11 to 13 */}
          <LayerPanel
            projectName={project.name}
            settings={settings}
            onSettingsChange={(change) =>
              setSettings((current) => ({ ...current, ...change }))
            }
          />
          <Toolbar
            measuring={measuring}
            onMeasuringChange={setMeasuring}
            onResetView={doNothing}
            onZoomIn={doNothing}
            onZoomOut={doNothing}
            onFaceNorth={doNothing}
          />
          <StatusBar longitude="—" latitude="—" height="—" loading={loading} />
        </>
      )}
    </main>
  )
}

function doNothing() {}

// lets the pilot measurements reach the scene; never part of a production build
function exposeViewer(viewer: Viewer) {
  if (import.meta.env.DEV) Object.assign(window, { viewer })
}

export default App
