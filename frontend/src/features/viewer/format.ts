const meters = new Intl.NumberFormat("vi-VN", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  // never writes "-0,0"
  signDisplay: "negative",
})

export function formatMeters(value: number) {
  return `${meters.format(value)} m`
}

export function formatDegrees(value: number) {
  return `${value.toFixed(5)}°`
}
