#!/bin/bash
# usage: run-terrain.sh <dem> <out>
set -euo pipefail

dem=$1
out=$2
temporary="$(dirname "$out")/tmp-$(basename "$out")"

if [ -e "$out" ]; then
  echo "$out exists, nothing to do"
  exit 0
fi

rm -rf "$temporary"
mkdir -p "$temporary"
ctb-tile -q -f Mesh -C -N -o "$temporary" "$dem"
ctb-tile -q -f Mesh -C -N -l -o "$temporary" "$dem"
test -s "$temporary/layer.json"
mv "$temporary" "$out"
