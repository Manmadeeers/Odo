#!/bin/sh
set -eu

project_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_dir"

compose() {
  sudo docker compose \
    --env-file .env.production \
    -f compose.production.yaml \
    "$@"
}

echo "Pulling deployment images..."
compose pull

echo "Starting PostgreSQL..."
compose up -d --wait --wait-timeout 120 db

echo "Running database migrations..."
compose run --rm --no-deps api npm run migration:run:prod

echo "Starting the complete Odo stack..."
compose up -d --wait --wait-timeout 1800

echo "Deployment status:"
compose ps
