import { heightColors } from "../height-shader"

interface HeightLegendProps {
  minHeight: number
  maxHeight: number
}

export function HeightLegend({ minHeight, maxHeight }: HeightLegendProps) {
  const labels = [1, 0.75, 0.5, 0.25, 0].map((share) =>
    Math.round(minHeight + share * (maxHeight - minHeight))
  )

  return (
    <aside
      aria-label="Chú giải độ cao"
      className="absolute right-4 bottom-13 flex flex-col gap-2 rounded-2xl bg-card p-3 text-xs font-medium text-card-foreground shadow-md ring-1 ring-foreground/5"
    >
      Độ cao (m)
      <div className="flex h-40 gap-2">
        <div
          aria-hidden
          className="flex w-3.5 flex-col-reverse overflow-hidden rounded-sm"
        >
          {heightColors.map((color) => (
            <div
              key={color}
              className="flex-1"
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
        <div className="flex flex-col justify-between text-right lining-nums tabular-nums">
          {labels.map((label, index) => (
            <span key={index}>{label}</span>
          ))}
        </div>
      </div>
    </aside>
  )
}
