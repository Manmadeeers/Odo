# Seed captured territories on the Odo VPS

The seed file at `deploy/seeds/captured-territories.sql` adds eight captured
territories around Minsk. It assigns them to existing users first and adds up
to three map-only demo users as fallback owners.

The seed is idempotent: running it again does not duplicate its activities,
territories, or demo accounts. Existing passwords and existing territory
colors are not changed. The demo accounts use disabled password hashes and
cannot sign in.

## 1. Deploy the territory schema first

The production deployment runs migrations before bringing up the full stack:

```bash
cd /opt/odo
./deploy/deploy.sh
```

Confirm that the territory migration is present:

```bash
cd /opt/odo
sudo docker compose \
  --env-file .env.production \
  -f compose.production.yaml \
  exec -T db sh -lc \
  'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT to_regclass('"'"'public.territories'"'"');"'
```

The result must be `territories`. Do not load the seed if it is blank.

## 2. Copy the seed to the VPS

If the seed is already included in the deployed `/opt/odo` checkout, skip this
step. Otherwise, run this from your development computer:

```bash
scp deploy/seeds/captured-territories.sql manmad@YOUR_VPS_IP:/opt/odo/deploy/seeds/
```

## 3. Back up the production database

Run on the VPS:

```bash
cd /opt/odo
mkdir -p backups
backup="backups/odo-before-territory-seed-$(date -u +%Y%m%dT%H%M%SZ).dump"
sudo docker compose \
  --env-file .env.production \
  -f compose.production.yaml \
  exec -T db sh -lc \
  'pg_dump -Fc -U "$POSTGRES_USER" -d "$POSTGRES_DB"' > "$backup"
chmod 600 "$backup"
echo "Backup written to $backup"
```

Keep this dump until the seeded data has been checked in the web application.

## 4. Load the seed

Run on the VPS from `/opt/odo`:

```bash
sudo docker compose \
  --env-file .env.production \
  -f compose.production.yaml \
  exec -T db sh -lc \
  'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  < deploy/seeds/captured-territories.sql
```

The command runs in one transaction. Any error rolls back the complete seed.
At the end, it prints the eight territory IDs, owners, colors, areas, and
capture dates.

## 5. Verify the result

```bash
sudo docker compose \
  --env-file .env.production \
  -f compose.production.yaml \
  exec -T db sh -lc \
  'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "
    SELECT u.email, u.territory_color, count(t.id) AS territories
    FROM users u
    JOIN territories t ON t.user_id = u.id
    WHERE t.id::text LIKE '"'"'b0000000-0000-4000-8000-%'"'"'
    GROUP BY u.id, u.email, u.territory_color
    ORDER BY u.email;
  "'
```

Then sign in to Odo and open the **Territory** tab. The map should fit to the
seeded polygons around Minsk.

## Optional cleanup

This removes only data owned by this seed. It leaves existing users and their
chosen colors intact. The demo users are removed as well.

```bash
sudo docker compose \
  --env-file .env.production \
  -f compose.production.yaml \
  exec -T db sh -lc \
  'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "
    BEGIN;
    DELETE FROM tracked_activities
      WHERE id::text LIKE '"'"'a0000000-0000-4000-8000-%'"'"';
    DELETE FROM users
      WHERE email::text LIKE '"'"'%@seed.odo.invalid'"'"';
    COMMIT;
  "'
```

Deleting the seeded tracked activities also deletes their territories through
the database foreign key.
