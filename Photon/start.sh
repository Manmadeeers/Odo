#!/bin/bash
set -euo pipefail

cd /data
if [[ ! -f photon_data/.belarus-ru-be-en-ready ]]; then
  curl -fsSL --retry 3 -o belarus.jsonl.zst \
    https://download1.graphhopper.com/public/europe/belarus/photon-dump-belarus-1.0-latest.jsonl.zst
  # OpenSearch can time out recovering an interrupted import. Rebuild only
  # the generated index in this dedicated volume, after the download succeeds.
  zstd -t belarus.jsonl.zst
  rm -rf /data/photon_data
  zstd -dc belarus.jsonl.zst | java -Xmx"${PHOTON_IMPORT_HEAP:-3g}" -jar /opt/photon.jar import \
    -import-file - -country-codes BY -languages ru,be,en
  touch photon_data/.belarus-ru-be-en-ready
  rm -f belarus.jsonl.zst
fi

exec java -Xmx1g -jar /opt/photon.jar serve -listen-ip 0.0.0.0
