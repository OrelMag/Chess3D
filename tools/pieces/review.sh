#!/bin/sh
# review.sh PIECES AZIMUTHS OUT [--fast] : rebuild and render for inspection
cd "$(dirname "$0")" && "${PY:-python}" build.py "$1" $4 && "${BLENDER:-blender}" -b -P preview.py -- "../../public/models/_$1.glb" "$3" "$1" "$2" 2>&1 | grep -iE "error|Trace" ; true
