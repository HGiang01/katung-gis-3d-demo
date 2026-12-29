import type { Viewer } from "cesium"
import { useEffect, useState } from "react"

import { fetchProject } from "@/api/projects"
import type { ProjectDto } from "@/api/types"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

import { defaultLayerSettings } from "./layer-settings"
import { SceneView } from "./scene-view"
import { HeightLegend } from "./ui/height-legend"
import { LayerPanel } from "./ui/layer-panel"
import { StatusBar } from "./ui/status-bar"
import { Toolbar } from "./ui/toolbar"

export function ViewerPage({ slug }: { slug: string }) {
  const [project, setProject] = useState<ProjectDto>()
  const [projectFailed, setProjectFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const [settings, setSettings] = useState(defaultLayerSettings)
  const [cloudFailed, setCloudFailed] = useState(false)
  const [measuring, setMeasuring] = useState(false)

  useEffect(() => {
    fetchProject(slug)
      .then(setProject)
      .catch(() => setProjectFailed(true))
  }, [slug])

  if (projectFailed)
    return (
      <main className="flex h-svh items-center justify-center p-4">
        <Alert variant="destructive" className="w-fit">
          <AlertTitle>Không tải được thông tin dự án</AlertTitle>
          <AlertDescription>
            Kiểm tra máy chủ rồi tải lại trang.
          </AlertDescription>
        </Alert>
      </main>
    )

  if (!project) return null

  const pointCloud = project.layers.find((layer) => layer.kind === "pointcloud")
  const showLegend =
    settings.colorMode === "height" && settings.cloudVisible && !cloudFailed

  return (
    <main className="relative h-svh overflow-hidden">
      <SceneView
        project={project}
        settings={settings}
        cloudFailed={cloudFailed}
        onCloudFail={() => setCloudFailed(true)}
        onReady={exposeViewer}
        onLoadingChange={setLoading}
      />
      <LayerPanel
        projectName={project.name}
        settings={settings}
        onSettingsChange={(change) =>
          setSettings((current) => ({ ...current, ...change }))
        }
        cloudFailed={cloudFailed}
        onCloudRetry={() => setCloudFailed(false)}
      />
      {/* shortcut: only the layer panel changes the scene, connect the toolbar and coordinates in tasks 12 and 13 */}
      <Toolbar
        measuring={measuring}
        onMeasuringChange={setMeasuring}
        onResetView={doNothing}
        onZoomIn={doNothing}
        onZoomOut={doNothing}
        onFaceNorth={doNothing}
      />
      {pointCloud && showLegend && (
        <HeightLegend
          minHeight={pointCloud.options.minHeight}
          maxHeight={pointCloud.options.maxHeight}
        />
      )}
      <StatusBar longitude="—" latitude="—" height="—" loading={loading} />
    </main>
  )
}

function doNothing() {}

// lets the browser tests reach the scene; never part of a production build
function exposeViewer(viewer: Viewer) {
  if (import.meta.env.DEV) Object.assign(window, { viewer })
}
