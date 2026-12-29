import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter } from "@/components/ui/card"

import { formatMeters } from "../format"
import type { Measurement } from "../measure"

interface MeasureCardProps {
  result: Measurement
  onRestart: () => void
  onClear: () => void
}

export function MeasureCard({ result, onRestart, onClear }: MeasureCardProps) {
  return (
    <Card
      role="region"
      aria-label="Kết quả đo khoảng cách"
      size="sm"
      className="w-66"
    >
      <CardContent>
        <dl className="grid grid-cols-[1fr_auto] gap-2">
          <Row label="Khoảng cách thẳng" value={result.straight} />
          <Row label="Khoảng cách ngang" value={result.horizontal} />
          <Row label="Chênh cao" value={result.heightDiff} />
        </dl>
      </CardContent>
      <CardFooter className="gap-2 border-t">
        <Button
          variant="secondary"
          size="sm"
          className="flex-1"
          onClick={onRestart}
        >
          Đo lại
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="flex-1"
          onClick={onClear}
        >
          Xóa
        </Button>
      </CardFooter>
    </Card>
  )
}

function Row({ label, value }: { label: string; value: number }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-medium lining-nums tabular-nums">
        {formatMeters(value)}
      </dd>
    </>
  )
}
