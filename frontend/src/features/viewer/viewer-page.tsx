import type { Viewer } from "cesium"
import { useCallback, useEffect, useRef, useState } from "react"

import { fetchProject } from "@/api/projects"
import type { ProjectDto } from "@/api/types"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"

import { defaultLayerSettings } from "./layer-settings"
import { LiveStatusBar } from "./live-status-bar"
import { LiveToolbar } from "./live-toolbar"
import { MeasureOverlay } from "./measure-overlay"
import { SceneView } from "./scene-view"
import { HeightLegend } from "./ui/height-legend"
import { LayerPanel } from "./ui/layer-panel"
import { MeasureCard } from "./ui/measure-card"
import { useMeasure } from "./use-measure"

export function ViewerPage({ slug }: { slug: string }) {
  const [project, setProject] = useState<ProjectDto>()
  const [projectFailed, setProjectFailed] = useState(false)
  const [viewer, setViewer] = useState<Viewer>()
  const [loading, setLoading] = useState(true)
  const [settings, setSettings] = useState(defaultLayerSettings)
  const [cloudFailed, setCloudFailed] = useState(false)
  const measurement = useMeasure()
  const measureButtonRef = useRef<HTMLButtonElement>(null)

  const handleReady = useCallback((newViewer: Viewer) => {
    setViewer(newViewer)
    // lets the browser tests reach the scene; never part of a production build
    if (import.meta.env.DEV) Object.assign(window, { viewer: newViewer })
  }, [])

  useEffect(() => {
    let outdated = false
    fetchProject(slug)
      .then((loaded) => !outdated && setProject(loaded))
      .catch(() => !outdated && setProjectFailed(true))
    return () => {
      outdated = true
    }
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
        onReady={handleReady}
        onLoadingChange={setLoading}
      >
        <MeasureOverlay
          active={measurement.active}
          points={measurement.points}
          onPick={measurement.addPoint}
        />
      </SceneView>
      <LayerPanel
        projectName={project.name}
        settings={settings}
        onSettingsChange={(change) =>
          setSettings((current) => ({ ...current, ...change }))
        }
        cloudFailed={cloudFailed}
        onCloudRetry={() => setCloudFailed(false)}
      />
      <LiveToolbar
        viewer={viewer}
        project={project}
        measureButtonRef={measureButtonRef}
        measuring={measurement.active}
        onMeasuringChange={measurement.changeActive}
      />
      <div className="pointer-events-none absolute right-4 bottom-13 flex items-end gap-4 *:pointer-events-auto">
        {measurement.result && (
          <MeasureCard
            result={measurement.result}
            onRestart={() => {
              measurement.restart()
              // the card disappears, so keyboard focus returns to the tool
              measureButtonRef.current?.focus()
            }}
            onClear={() => {
              measurement.changeActive(false)
              measureButtonRef.current?.focus()
            }}
          />
        )}
        {pointCloud && showLegend && (
          <HeightLegend
            minHeight={pointCloud.options.minHeight}
            maxHeight={pointCloud.options.maxHeight}
          />
        )}
      </div>
      <LiveStatusBar viewer={viewer} sceneLoading={loading} />
    </main>
  )
}
