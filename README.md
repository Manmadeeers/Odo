# Odo:The Bike Tracker App

Odo is the Bike Tracker app that offer full experience 
of route planning, tracking and wast social features
like routes sharing and testing, and territory capture

Odo consists of the server [API](https://github.com/Manmadeeers/Odo/blob/main/Api/README.md),
[Web](https://github.com/Manmadeeers/Odo/blob/main/Web/README.md) app deployed on Nginx server
as a static bundle and [Mobile](https://github.com/Manmadeeers/Odo/blob/main/Mobile/README.md) app
which offers all tracking features

## Local development

Start Docker Desktop and run these commands from the repository root. On a
fresh installation, let Photon build its Belarus index first to reduce peak
memory usage. This can take several minutes. Later starts reuse the index.

```bash
docker --context desktop-linux compose up -d --build --wait photon
```

Start the full stack. Compose builds the working tree, applies pending
database migrations and waits for all six services to be ready.

```bash
docker --context desktop-linux compose --profile maps up -d --build --wait
docker --context desktop-linux compose --profile maps ps
```

Open [Odo](http://localhost:5173) and register a local account. Check
[API health through Vite](http://localhost:5173/api/health) and read test
email in [Mailpit](http://localhost:8025). All published ports bind to loopback.
The API connects to PostGIS and Mailpit on the Compose network. No production
environment file or host Node installation is needed.

Edits under `Api/src` and `Web/src` reload automatically. Rebuild after changing
dependencies and restart the API after adding a migration. For a smaller stack,
omit `--profile maps` on startup. Recording new territories and planning routes
require Valhalla. Destination search requires Photon. Check their readiness at
[Valhalla status](http://localhost:8002/status) and [Photon status](http://localhost:2322/status).

To try the Minsk sample on a fresh local database, run this once before
registering. The seed assigns eight zones to three demo riders. If you already
have local accounts, it prefers them as owners and assigns missing colors.

```bash
docker --context desktop-linux compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -v ON_ERROR_STOP=1' < deploy/seeds/captured-territories.sql
```

View logs or stop the stack while keeping the database and map volumes:

```bash
docker --context desktop-linux compose --profile maps logs -f api web
docker --context desktop-linux compose --profile maps down
```
