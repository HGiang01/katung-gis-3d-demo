import {
  RiAddLine,
  RiFocus3Line,
  RiRulerLine,
  RiSubtractLine,
} from "@remixicon/react"

import type { Ref } from "react"

import { Separator } from "@/components/ui/separator"

import { IconButton } from "./icon-button"

interface ToolbarProps {
  measureButtonRef?: Ref<HTMLButtonElement>
  measuring: boolean
  onMeasuringChange: (measuring: boolean) => void
  /** Where the camera looks, in degrees clockwise from north. */
  heading: number
  onResetView: () => void
  onZoomIn: () => void
  onZoomOut: () => void
  onFaceNorth: () => void
}

export function Toolbar({
  measureButtonRef,
  measuring,
  onMeasuringChange,
  heading,
  onResetView,
  onZoomIn,
  onZoomOut,
  onFaceNorth,
}: ToolbarProps) {
  return (
    <nav
      aria-label="Công cụ điều hướng và đo đạc 3D"
      className="absolute top-4 right-4 flex flex-col items-center gap-1 rounded-3xl bg-card p-1 text-card-foreground shadow-md ring-1 ring-foreground/5"
    >
      <IconButton
        ref={measureButtonRef}
        label="Đo khoảng cách"
        aria-pressed={measuring}
        variant={measuring ? "default" : "ghost"}
        onClick={() => onMeasuringChange(!measuring)}
      >
        <RiRulerLine />
      </IconButton>
      <IconButton
        label="Về góc nhìn ban đầu"
        variant="ghost"
        onClick={onResetView}
      >
        <RiFocus3Line />
      </IconButton>
      <Separator className="my-1 data-horizontal:w-6" />

      <IconButton label="Phóng to" variant="ghost" onClick={onZoomIn}>
        <RiAddLine />
      </IconButton>
      <IconButton label="Thu nhỏ" variant="ghost" onClick={onZoomOut}>
        <RiSubtractLine />
      </IconButton>
      <Separator className="my-1 data-horizontal:w-6" />

      <IconButton
        label="Hướng Bắc"
        aria-label="La bàn hướng Bắc"
        variant="ghost"
        onClick={onFaceNorth}
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="size-5.5"
          style={{ rotate: `${-heading}deg` }}
        >
          <circle cx="12" cy="12" r="9.5" className="fill-none stroke-border" />
          <path d="M12 4.5 14.2 12H9.8Z" className="fill-primary" />
          <path d="M12 19.5 14.2 12H9.8Z" className="fill-muted-foreground" />
        </svg>
      </IconButton>
    </nav>
  )
}
