import { RiLoaderLine } from "@remixicon/react"

import { Separator } from "@/components/ui/separator"

interface StatusBarProps {
  /** Formatted values, or "—" when the cursor is outside the data. */
  longitude: string
  latitude: string
  height: string
  loading: boolean
}

export function StatusBar({
  longitude,
  latitude,
  height,
  loading,
}: StatusBarProps) {
  return (
    <footer
      aria-label="Thanh trạng thái tọa độ và tải dữ liệu"
      className="absolute inset-x-0 bottom-0 flex h-8 items-center justify-between gap-4 bg-primary px-4 text-xs font-medium text-primary-foreground"
    >
      <div className="flex h-3.5 items-center gap-4 lining-nums tabular-nums">
        <span>Kinh độ {longitude}</span>
        <Separator orientation="vertical" className="opacity-30" />
        <span>Vĩ độ {latitude}</span>
        <Separator orientation="vertical" className="opacity-30" />
        <span>Độ cao {height}</span>
      </div>

      <div role="status" className="flex items-center gap-2">
        {loading && (
          <>
            <RiLoaderLine aria-hidden className="size-4 animate-spin" />
            Đang tải dữ liệu…
          </>
        )}
      </div>
    </footer>
  )
}
