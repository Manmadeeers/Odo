#!/bin/sh
set -eu

project_dir=/opt/odo

if [ ! -f "$project_dir/compose.production.yaml" ]; then
  exit 0
fi

cd "$project_dir"

if sudo docker compose \
  --env-file .env.production \
  -f compose.production.yaml \
  ps --services --status running | grep -qx nginx; then
  sudo docker compose \
    --env-file .env.production \
    -f compose.production.yaml \
    exec -T nginx nginx -s reload
fi
