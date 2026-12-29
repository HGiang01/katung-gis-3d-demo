import {
  RiArrowUpSLine,
  RiErrorWarningLine,
  RiStackLine,
} from "@remixicon/react"
import { useRef, useState } from "react"
import { flushSync } from "react-dom"

import logo from "@/assets/logo.png"
import { Alert, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Field,
  FieldGroup,
  FieldLabel,
  FieldTitle,
} from "@/components/ui/field"
import { Separator } from "@/components/ui/separator"
import { Slider } from "@/components/ui/slider"
import { Switch } from "@/components/ui/switch"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

import type { ColorMode, LayerSettings } from "../layer-settings"
import { IconButton } from "./icon-button"

interface LayerPanelProps {
  projectName: string
  settings: LayerSettings
  onSettingsChange: (change: Partial<LayerSettings>) => void
  cloudFailed: boolean
  onCloudRetry: () => void
}

export function LayerPanel({
  projectName,
  settings,
  onSettingsChange,
  cloudFailed,
  onCloudRetry,
}: LayerPanelProps) {
  const [expanded, setExpanded] = useState(true)
  const expandButtonRef = useRef<HTMLButtonElement>(null)
  const collapseButtonRef = useRef<HTMLButtonElement>(null)
  const cloudSwitchRef = useRef<HTMLButtonElement>(null)

  const changeExpanded = (nextExpanded: boolean) => {
    // the clicked button disappears, so keyboard focus moves to the other one
    flushSync(() => setExpanded(nextExpanded))
    const nextButton = nextExpanded ? collapseButtonRef : expandButtonRef
    nextButton.current?.focus()
  }

  const retryCloud = () => {
    // the retry button disappears, so keyboard focus moves to the switch
    flushSync(onCloudRetry)
    cloudSwitchRef.current?.focus()
  }

  return (
    <div className="absolute top-4 left-4">
      {!expanded && (
        // the outline button is transparent in dark mode
        <div className="rounded-full bg-card shadow-md">
          <IconButton
            ref={expandButtonRef}
            label="Lớp dữ liệu"
            aria-label="Mở bảng lớp dữ liệu"
            aria-expanded={false}
            aria-controls="layer-panel"
            tooltipSide="right"
            variant="outline"
            onClick={() => changeExpanded(true)}
          >
            <RiStackLine />
          </IconButton>
        </div>
      )}

      <Card
        id="layer-panel"
        role="region"
        aria-label="Bảng điều khiển lớp dữ liệu"
        size="sm"
        className="w-75"
        hidden={!expanded}
      >
        <CardContent>
          <img
            src={logo}
            alt="DiG Trần Vương"
            className="h-14 w-auto dark:brightness-0 dark:invert"
          />
        </CardContent>
        <Separator />

        <CardHeader className="items-center">
          <CardTitle>
            <h1 className="font-semibold lining-nums">{projectName}</h1>
          </CardTitle>
          <CardAction className="row-span-1 self-center">
            <IconButton
              ref={collapseButtonRef}
              label="Thu gọn"
              aria-label="Thu gọn bảng lớp dữ liệu"
              aria-expanded
              aria-controls="layer-panel"
              tooltipSide="right"
              variant="outline"
              size="icon-sm"
              onClick={() => changeExpanded(false)}
            >
              <RiArrowUpSLine />
            </IconButton>
          </CardAction>
        </CardHeader>
        <Separator />

        <CardContent>
          <FieldGroup className="gap-4">
            <h2 className="text-xs font-medium text-muted-foreground">
              Lớp dữ liệu
            </h2>

            <Field orientation="horizontal">
              <FieldLabel htmlFor="ortho-visible">Ảnh trực giao</FieldLabel>
              <Switch
                id="ortho-visible"
                checked={settings.orthoVisible}
                onCheckedChange={(orthoVisible) =>
                  onSettingsChange({ orthoVisible })
                }
              />
            </Field>
            <Field>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Độ mờ</span>
                <span className="font-medium lining-nums tabular-nums">
                  {settings.orthoOpacity}%
                </span>
              </div>
              {/* shadcn's Slider cannot pass a name to its thumb, a label around it does */}
              <label>
                <span className="sr-only">Độ mờ Ảnh trực giao</span>
                <Slider
                  value={[settings.orthoOpacity]}
                  onValueChange={(value) =>
                    onSettingsChange({ orthoOpacity: [value].flat()[0] })
                  }
                />
              </label>
            </Field>

            <Separator />

            <Field orientation="horizontal" data-disabled={cloudFailed}>
              <FieldLabel htmlFor="cloud-visible">Point cloud</FieldLabel>
              <Switch
                ref={cloudSwitchRef}
                id="cloud-visible"
                disabled={cloudFailed}
                checked={settings.cloudVisible && !cloudFailed}
                onCheckedChange={(cloudVisible) =>
                  onSettingsChange({ cloudVisible })
                }
              />
            </Field>
            {cloudFailed ? (
              <Alert variant="destructive">
                <RiErrorWarningLine />
                <AlertTitle>Không tải được point cloud</AlertTitle>
                <Button
                  variant="outline"
                  size="sm"
                  className="col-start-2 mt-2 justify-self-end"
                  onClick={retryCloud}
                >
                  Thử lại
                </Button>
              </Alert>
            ) : (
              <Field>
                <FieldTitle
                  id="color-mode-label"
                  className="text-xs text-muted-foreground"
                >
                  Tô màu
                </FieldTitle>
                <ToggleGroup
                  aria-labelledby="color-mode-label"
                  variant="outline"
                  size="sm"
                  spacing={0}
                  deselectable={false}
                  value={[settings.colorMode]}
                  onValueChange={([colorMode]) =>
                    onSettingsChange({ colorMode: colorMode as ColorMode })
                  }
                >
                  <ToggleGroupItem value="rgb" className={colorItemClassName}>
                    RGB
                  </ToggleGroupItem>
                  <ToggleGroupItem
                    value="height"
                    className={colorItemClassName}
                  >
                    Độ cao
                  </ToggleGroupItem>
                </ToggleGroup>
              </Field>
            )}
          </FieldGroup>
        </CardContent>
      </Card>
    </div>
  )
}

// the reference design fills the selected option with the primary color
const colorItemClassName =
  "flex-1 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
