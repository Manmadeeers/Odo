# Odo API

Odo's NestJS REST API uses Fastify, TypeORM, PostgreSQL, and PostGIS.
Odo hosts Valhalla for bicycle routing and Photon for destination search.

## Run locally

For the API and web app in containers, follow the [local Compose guide](../README.md#local-development).
To run Nest on the host instead, start just the supporting services from the repository root:

```bash
docker compose up -d db mailpit valhalla photon
```

On its first start, Valhalla downloads the Belarus OpenStreetMap extract and
builds routing tiles in the persistent `valhalla_data` Docker volume. This can
take several minutes. Follow the build and check readiness with:

```bash
docker compose logs -f valhalla
curl http://127.0.0.1:8002/status
```

Do not send route requests until the status endpoint responds successfully.
Subsequent starts reuse the generated tiles.

Photon builds a separate [destination search index](#destination-search)
on first start. Check its readiness with `curl http://127.0.0.1:2322/status`.

Then start the API:

```bash
cd Api
cp .env.example .env
npm ci
npm run migration:run
npm run start:dev
```

The API is available at `http://localhost:3000`; health status is exposed at
`GET /health`.

Development emails are captured by Mailpit. Its inbox is available at
`http://localhost:8025`; no messages are delivered to real recipients.

Generate a real JWT secret before using the API outside local development:

```bash
openssl rand -base64 32
```

Authentication endpoints:

```text
POST /auth/register
POST /auth/login
POST /auth/refresh-token
POST /auth/logout
POST /auth/change-password
POST /auth/forgot-password
POST /auth/reset-password
GET /users/me
GET /admin/users
PATCH /admin/users/:id/role
DELETE /admin/users/:id
POST /routes/preview
POST /routes/export/gpx
```

Registering creates an account that can sign in immediately. Registration does
not issue access or refresh tokens; clients should continue to the login flow.

Refresh tokens are single-use and rotated by `POST /auth/refresh-token`.
Authenticated requests use `Authorization: Bearer <access token>`. Logging out
revokes the current session, so neither its access token nor refresh token can
be used again.

Every newly registered account has the `user` role. Authentication responses
and `GET /users/me` include the account's current `role`. Bootstrap the first
admin through a trusted database connection after running migrations:

```sql
UPDATE users SET role = 'admin' WHERE email = 'admin@example.com';
```

Admin endpoints require an authenticated account whose current database role
is `admin`. An admin can list all accounts, change another account's role by
sending `{ "role": "admin" }` or `{ "role": "user" }`, and delete another
account. Admins cannot change their own role or delete their own account, which
prevents accidental self-lockout.

`POST /auth/change-password` requires an access token plus `currentPassword`
and `newPassword`. A successful change keeps the current session active and
revokes the user's other sessions.

Expired sessions and password-reset tokens are removed periodically. Configure
the interval with
`AUTH_CLEANUP_INTERVAL_MINUTES`.

Password recovery starts with an email address and always returns the same
accepted response, whether or not an account exists:

```json
{ "email": "rider@example.com" }
```

Submit the token from the reset email together with the new password:

```json
{
  "token": "<password reset token>",
  "newPassword": "at least 12 characters"
}
```

## Email

The API's mail service uses SMTP settings from the environment. Local defaults
point to Mailpit:

```text
MAIL_HOST=127.0.0.1
MAIL_PORT=1025
MAIL_SECURE=false
MAIL_FROM=Odo <noreply@odo.local>
```

`MAIL_USER` and `MAIL_PASSWORD` are optional locally. To use Brevo later, set
the same variables to its SMTP host, port, username, and key; application code
does not need to change.

## Bicycle routing

The API exposes Valhalla through `POST /routes/preview`. Clients do not call
Valhalla directly. This keeps the upstream service private and gives the mobile
app a stable Odo response format.

The endpoint requires an access token and is limited to 20 requests per minute
per client. It accepts between 2 and 25 ordered locations. Latitude must be
between `-90` and `90`; longitude must be between `-180` and `180`.

```bash
curl http://localhost:3000/routes/preview \
  -H 'Authorization: Bearer <access token>' \
  -H 'Content-Type: application/json' \
  -d '{
    "locations": [
      { "lat": 53.9006, "lon": 27.5590 },
      { "lat": 53.9111, "lon": 27.5733 }
    ]
  }'
```

Odo always requests Valhalla's `bicycle` costing model. Successful responses
use meters and seconds and contain one leg for each pair of route break points:

```json
{
  "distanceMeters": 5420,
  "durationSeconds": 1180,
  "polylinePrecision": 6,
  "legs": [
    {
      "distanceMeters": 5420,
      "durationSeconds": 1180,
      "encodedPolyline": "<Valhalla polyline6>",
      "maneuvers": [
        {
          "instruction": "Turn right onto the cycleway.",
          "distanceMeters": 120,
          "durationSeconds": 30,
          "beginShapeIndex": 0,
          "endShapeIndex": 8,
          "type": 10
        }
      ]
    }
  ]
}
```

Route shapes use six decimal places of polyline precision. Decode them as
polyline6; a standard precision-5 decoder produces incorrect coordinates.

To download a planned route for use in a phone mapping app, send the same
locations plus an optional name to `POST /routes/export/gpx`:

```bash
curl http://localhost:3000/routes/export/gpx \
  -H 'Authorization: Bearer <access token>' \
  -H 'Content-Type: application/json' \
  -d '{
    "name": "Saturday ride",
    "locations": [
      { "lat": 53.9006, "lon": 27.5590 },
      { "lat": 53.9111, "lon": 27.5733 }
    ]
  }' \
  --output saturday-ride.gpx
```

The response is a downloadable GPX 1.1 track with content type
`application/gpx+xml`. It can be imported into mapping and navigation apps that
support GPX tracks. Omitting `name` uses `Odo bicycle route`.

Routing-related responses include:

- `400 Bad Request` when the locations are invalid or Valhalla cannot calculate
  a route for them.
- `401 Unauthorized` when the access token is missing, invalid, or belongs to
  an inactive session.
- `429 Too Many Requests` when the route-specific rate limit is exceeded.
- `502 Bad Gateway` when Valhalla is unavailable or returns an invalid response.
- `504 Gateway Timeout` when Valhalla exceeds the configured timeout.

### Routing configuration

The API reads these values from `Api/.env`:

```text
VALHALLA_URL=http://127.0.0.1:8002
VALHALLA_TIMEOUT_MS=10000
```

`VALHALLA_URL` should remain private to the API. The default is correct when
Nest runs on the host. If the API is moved into the Compose network, use
`http://valhalla:8002` instead.

Route preview, save, and direct GPX export requests accept the optional
`prioritizeBikeRoutes` boolean. When enabled, the API asks Valhalla to prefer
dedicated cycling infrastructure and regular roads over shared pedestrian
paths, poor surfaces, and steps. It defaults to `false`, so existing clients
keep the standard Valhalla bicycle profile.

The Compose service can be customized with:

```text
VALHALLA_PORT=8002
VALHALLA_TILE_URL=https://download.geofabrik.de/europe/belarus-latest.osm.pbf
VALHALLA_BUILD_ELEVATION=False
VALHALLA_SERVER_THREADS=2
```

Changing the tile source or enabling elevation may cause Valhalla to download
additional data and rebuild its routing graph.

## Destination search

The Photon service imports the [Belarus JSON extract](https://download1.graphhopper.com/public/europe/belarus/index.html)
on first start. It indexes Russian, Belarusian, and English names together
in the persistent `photon_data` volume. The first import takes several minutes.
Local Compose limits Photon to 2 GiB and sets `PHOTON_IMPORT_HEAP=1g`.
The image defaults to a 3 GiB import heap when that variable is unset.
The running search service uses a 1 GiB heap limit and reuses the index on restart.
Existing local installations should set `PHOTON_URL=http://127.0.0.1:2322` in
`Api/.env` and restart the API. Production Compose uses `http://photon:2322`
on the private network.

From the repository root, check readiness and the Russian spelling of Mir Castle:

```bash
docker compose up -d --wait photon
curl -fsSG http://127.0.0.1:2322/api --data-urlencode 'q=Мирский замок' -d 'countrycode=BY&limit=1&lang=ru'
```

The same castle in Mir should appear first for `Мірскі замак` and `Mir Castle`.
The API always requests Belarus and discards results with a missing or foreign
country code. The app locale selects the preferred display language. Search
coverage depends on the translations recorded in OpenStreetMap.

Run the API regression tests against the running index from `Api/`:

```bash
TEST_PHOTON_URL=http://127.0.0.1:2322 npm test -- src/modules/routing/destination-search.service.spec.ts
```

To refresh the index, stop Photon, remove only the marker from its volume,
and start it again. Search is unavailable during the import.

```bash
docker compose stop photon
docker compose run --rm --no-deps --entrypoint rm photon -f /data/photon_data/.belarus-ru-be-en-ready
docker compose up -d --wait photon
```

## Migrations

After changing an entity, generate and review a migration:

```bash
npm run migration:generate -- src/database/migrations/DescribeChange
```

Useful migration commands:

```bash
npm run migration:show
npm run migration:run
npm run migration:revert
npm run migration:create -- src/database/migrations/DescribeChange
```

Never enable TypeORM schema synchronization; database changes belong in
versioned migrations.
