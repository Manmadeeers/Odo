#!/bin/sh
set -eu

project_dir=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$project_dir"

image_tag_env=

cleanup() {
  if [ -n "$image_tag_env" ]; then
    rm -f -- "$image_tag_env"
  fi
}

trap cleanup 0
trap 'exit 1' HUP INT TERM

if [ -n "${IMAGE_TAG:-}" ]; then
  case "$IMAGE_TAG" in
    [A-Za-z0-9_]* ) ;;
    * )
      echo "IMAGE_TAG must start with a letter, digit, or underscore" >&2
      exit 1
      ;;
  esac

  case "$IMAGE_TAG" in
    *[!A-Za-z0-9_.-]* )
      echo "IMAGE_TAG contains invalid Docker tag characters" >&2
      exit 1
      ;;
  esac

  image_tag_env=$(mktemp)
  printf 'IMAGE_TAG=%s\n' "$IMAGE_TAG" > "$image_tag_env"
fi

compose() {
  if [ -n "$image_tag_env" ]; then
    sudo docker compose \
      --env-file .env.production \
      --env-file "$image_tag_env" \
      -f compose.production.yaml \
      "$@"
  else
    sudo docker compose \
      --env-file .env.production \
      -f compose.production.yaml \
      "$@"
  fi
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
