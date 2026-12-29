#!/bin/bash
# usage: scripts/check-tiles.sh <slug> <version>
set -uo pipefail
export MSYS_NO_PATHCONV=1
cd "$(dirname "$0")/.."

slug=$1
version=$2
base=https://localhost
static="/tiles/static/$slug/$version"
immutable="cache-control: public, max-age=31536000, immutable"
failures=0

# curl for Windows often has no HTTP/2, so use the one in the nginx container
curl() { docker compose exec -T nginx curl "$@"; }

# check <path> <status> [expected header]...
check() {
  local path=$1 status=$2 headers problems=""
  shift 2
  headers=$(curl -sk --path-as-is --max-time 20 -o /dev/null -D - -H "Accept-Encoding: gzip" "$base$path" | tr -d '\r')

  grep -qi "^HTTP/2 $status" <<<"$headers" || problems+=" [expected HTTP/2 $status, got: $(head -1 <<<"$headers")]"
  for header in "$@"; do
    grep -qiF "$header" <<<"$headers" || problems+=" [missing $header]"
  done

  if [ -z "$problems" ]; then
    echo "ok    $path"
  else
    echo "FAIL  $path$problems"
    failures=$((failures + 1))
  fi
}

# the orthophoto tile in the middle of the image, read from Martin's own description
tilejson=$(curl -sk --max-time 20 "$base/tiles/ortho/$slug-$version")
ortho_tile=$(sed -n 's/.*"bounds":\[\([^]]*\)\].*/\1/p' <<<"$tilejson" | awk -F, '{
  pi = atan2(0, -1); n = 2 ^ 18; lon = ($1 + $3) / 2; lat = ($2 + $4) / 2 * pi / 180
  printf "18/%d/%d", (lon + 180) / 360 * n, (1 - log(sin(lat) / cos(lat) + 1 / cos(lat)) / pi) / 2 * n
}')
points_tile=$(curl -sk --compressed "$base$static/pointcloud/tileset.json" | grep -o '[^"]*\.pnts' | head -1)

check "/tiles/ortho/$slug-$version/$ortho_tile" 200 "content-type: image/webp" "$immutable"
check "$static/pointcloud/tileset.json" 200 "content-type: application/json" "content-encoding: gzip" "$immutable"
check "$static/pointcloud/$points_tile" 200 "content-encoding: gzip" "$immutable"
check "$static/terrain/layer.json" 200 "content-type: application/json" "$immutable"
check "$static/terrain/0/1/0.terrain" 200 "content-type: application/vnd.quantized-mesh" "content-encoding: gzip" "$immutable"

# must stay private
check "$static/manifest.json" 404
check "$static/ortho.mbtiles" 404
check "$static/pointcloud/../manifest.json" 404
check "$static/pointcloud/%2e%2e/manifest.json" 404

[ "$failures" -eq 0 ] || { echo "$failures checks failed"; exit 1; }
echo "all checks passed"
