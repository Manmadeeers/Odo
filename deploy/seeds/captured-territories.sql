\set ON_ERROR_STOP on

BEGIN;

DO $seed_check$
BEGIN
  IF to_regclass('public.territories') IS NULL
     OR NOT EXISTS (
       SELECT 1
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'tracked_activities'
         AND column_name = 'mode'
     )
  THEN
    RAISE EXCEPTION
      'Territory schema is missing. Deploy the territory feature and run migrations before this seed.';
  END IF;
END
$seed_check$;

-- Avoid racing with profile color changes while seed owners are selected.
LOCK TABLE users IN SHARE ROW EXCLUSIVE MODE;

-- These accounts make the seed useful even on a new database. They are map-only:
-- their deliberately disabled password hashes cannot be used to sign in.
INSERT INTO users (
  id,
  email,
  display_name,
  password_hash,
  email_verified_at,
  role,
  territory_color,
  created_at,
  updated_at
)
VALUES
  (
    'd0000000-0000-4000-8000-000000000001',
    'alina@seed.odo.invalid',
    'Alina',
    '!seeded-territory-map-only',
    now(),
    'user',
    NULL,
    '2026-10-01T09:00:00Z',
    now()
  ),
  (
    'd0000000-0000-4000-8000-000000000002',
    'maksim@seed.odo.invalid',
    'Maksim',
    '!seeded-territory-map-only',
    now(),
    'user',
    NULL,
    '2026-10-02T09:00:00Z',
    now()
  ),
  (
    'd0000000-0000-4000-8000-000000000003',
    'nina@seed.odo.invalid',
    'Nina',
    '!seeded-territory-map-only',
    now(),
    'user',
    NULL,
    '2026-10-03T09:00:00Z',
    now()
  )
ON CONFLICT (email) DO NOTHING;

-- Prefer real accounts. Demo accounts fill the remaining owner slots.
CREATE TEMP TABLE odo_seed_owners ON COMMIT DROP AS
SELECT
  id,
  row_number() OVER (
    ORDER BY
      CASE WHEN email::text LIKE '%@seed.odo.invalid' THEN 1 ELSE 0 END,
      created_at,
      id
  )::integer AS slot
FROM users
ORDER BY
  CASE WHEN email::text LIKE '%@seed.odo.invalid' THEN 1 ELSE 0 END,
  created_at,
  id
LIMIT 6;

-- Give seed owners without a color the first unused color in this palette.
WITH palette(color, position) AS (
  VALUES
    ('#d9573f', 1),
    ('#23653d', 2),
    ('#286f9b', 3),
    ('#8a4fa3', 4),
    ('#d58a21', 5),
    ('#0f8b8d', 6),
    ('#c44569', 7),
    ('#5b6cba', 8),
    ('#7b5e3b', 9),
    ('#2f7d67', 10),
    ('#a34f2c', 11),
    ('#6a5acd', 12)
),
available_colors AS (
  SELECT
    palette.color,
    row_number() OVER (ORDER BY palette.position)::integer AS slot
  FROM palette
  WHERE NOT EXISTS (
    SELECT 1 FROM users WHERE territory_color = palette.color
  )
),
owners_without_color AS (
  SELECT
    users.id,
    row_number() OVER (ORDER BY odo_seed_owners.slot)::integer AS slot
  FROM odo_seed_owners
  JOIN users USING (id)
  WHERE users.territory_color IS NULL
)
UPDATE users
SET
  territory_color = available_colors.color,
  updated_at = now()
FROM owners_without_color
JOIN available_colors USING (slot)
WHERE users.id = owners_without_color.id;

-- The palette normally covers every owner. This deterministic fallback still
-- guarantees a unique color if all palette colors are already in use.
DO $seed_colors$
DECLARE
  owner record;
  candidate varchar(7);
  attempt integer;
BEGIN
  FOR owner IN
    SELECT users.id
    FROM odo_seed_owners
    JOIN users USING (id)
    WHERE users.territory_color IS NULL
    ORDER BY odo_seed_owners.slot
  LOOP
    FOR attempt IN 0..1000 LOOP
      candidate := '#' || substr(
        md5(owner.id::text || ':odo-territory:' || attempt::text),
        1,
        6
      );
      IF NOT EXISTS (
        SELECT 1 FROM users WHERE territory_color = candidate
      ) THEN
        UPDATE users
        SET territory_color = candidate, updated_at = now()
        WHERE id = owner.id;
        EXIT;
      END IF;
    END LOOP;

    IF EXISTS (
      SELECT 1
      FROM users
      WHERE id = owner.id AND territory_color IS NULL
    ) THEN
      RAISE EXCEPTION 'Could not allocate a unique territory color for %', owner.id;
    END IF;
  END LOOP;
END
$seed_colors$;

CREATE TEMP TABLE odo_seed_definitions (
  slot integer PRIMARY KEY,
  activity_id uuid NOT NULL UNIQUE,
  client_id uuid NOT NULL UNIQUE,
  territory_id uuid NOT NULL UNIQUE,
  started_at timestamptz NOT NULL,
  duration_seconds integer NOT NULL,
  distance_meters integer NOT NULL,
  area_square_meters integer NOT NULL,
  coordinates jsonb NOT NULL
) ON COMMIT DROP;

-- Closed polygons around Minsk. Coordinates use GeoJSON order: [longitude, latitude].
INSERT INTO odo_seed_definitions VALUES
  (
    1,
    'a0000000-0000-4000-8000-000000000001',
    'c0000000-0000-4000-8000-000000000001',
    'b0000000-0000-4000-8000-000000000001',
    '2026-11-02T08:20:00Z',
    960,
    2140,
    289400,
    '[[27.5500,53.9090],[27.5580,53.9090],[27.5580,53.9040],[27.5500,53.9040],[27.5500,53.9090]]'
  ),
  (
    2,
    'a0000000-0000-4000-8000-000000000002',
    'c0000000-0000-4000-8000-000000000002',
    'b0000000-0000-4000-8000-000000000002',
    '2026-11-06T15:40:00Z',
    960,
    2460,
    376900,
    '[[27.5830,53.9140],[27.5925,53.9140],[27.5935,53.9085],[27.5860,53.9075],[27.5830,53.9140]]'
  ),
  (
    3,
    'a0000000-0000-4000-8000-000000000003',
    'c0000000-0000-4000-8000-000000000003',
    'b0000000-0000-4000-8000-000000000003',
    '2026-11-12T10:10:00Z',
    960,
    1980,
    231800,
    '[[27.5230,53.8940],[27.5305,53.8960],[27.5320,53.8910],[27.5260,53.8885],[27.5230,53.8940]]'
  ),
  (
    4,
    'a0000000-0000-4000-8000-000000000004',
    'c0000000-0000-4000-8000-000000000004',
    'b0000000-0000-4000-8000-000000000004',
    '2026-11-19T13:30:00Z',
    960,
    2870,
    482600,
    '[[27.5990,53.8890],[27.6085,53.8910],[27.6100,53.8845],[27.6020,53.8820],[27.5990,53.8890]]'
  ),
  (
    5,
    'a0000000-0000-4000-8000-000000000005',
    'c0000000-0000-4000-8000-000000000005',
    'b0000000-0000-4000-8000-000000000005',
    '2026-11-25T07:50:00Z',
    960,
    2210,
    318700,
    '[[27.5420,53.9280],[27.5505,53.9295],[27.5530,53.9240],[27.5450,53.9220],[27.5420,53.9280]]'
  ),
  (
    6,
    'a0000000-0000-4000-8000-000000000006',
    'c0000000-0000-4000-8000-000000000006',
    'b0000000-0000-4000-8000-000000000006',
    '2026-12-01T16:05:00Z',
    960,
    2630,
    409500,
    '[[27.5660,53.8860],[27.5755,53.8875],[27.5780,53.8810],[27.5690,53.8795],[27.5660,53.8860]]'
  ),
  (
    7,
    'a0000000-0000-4000-8000-000000000007',
    'c0000000-0000-4000-8000-000000000007',
    'b0000000-0000-4000-8000-000000000007',
    '2026-12-05T11:25:00Z',
    960,
    1840,
    207300,
    '[[27.6140,53.9220],[27.6205,53.9235],[27.6220,53.9190],[27.6160,53.9175],[27.6140,53.9220]]'
  ),
  (
    8,
    'a0000000-0000-4000-8000-000000000008',
    'c0000000-0000-4000-8000-000000000008',
    'b0000000-0000-4000-8000-000000000008',
    '2026-12-09T14:45:00Z',
    960,
    2350,
    344200,
    '[[27.5070,53.9160],[27.5155,53.9170],[27.5175,53.9115],[27.5095,53.9100],[27.5070,53.9160]]'
  );

WITH owner_count AS (
  SELECT count(*)::integer AS value FROM odo_seed_owners
),
assigned AS (
  SELECT definitions.*, owners.id AS user_id
  FROM odo_seed_definitions AS definitions
  CROSS JOIN owner_count
  JOIN odo_seed_owners AS owners
    ON owners.slot = 1 + ((definitions.slot - 1) % owner_count.value)
),
activity_points AS (
  SELECT
    assigned.activity_id,
    jsonb_agg(
      jsonb_build_object(
        'lat', (coordinate ->> 1)::double precision,
        'lon', (coordinate ->> 0)::double precision,
        'recordedAt', to_char(
          (
            assigned.started_at
            + (point_number - 1) * make_interval(secs => assigned.duration_seconds / 4)
          ) AT TIME ZONE 'UTC',
          'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'
        ),
        'accuracyMeters', 4.0,
        'altitudeMeters', NULL,
        'speedMetersPerSecond', 5.2
      )
      ORDER BY point_number
    ) AS points
  FROM assigned
  CROSS JOIN LATERAL jsonb_array_elements(assigned.coordinates)
    WITH ORDINALITY AS route_point(coordinate, point_number)
  GROUP BY assigned.activity_id
)
INSERT INTO tracked_activities (
  id,
  client_id,
  user_id,
  planned_route_id,
  planned_route_name,
  started_at,
  finished_at,
  duration_seconds,
  distance_meters,
  points,
  mode,
  created_at
)
SELECT
  assigned.activity_id,
  assigned.client_id,
  assigned.user_id,
  NULL,
  NULL,
  assigned.started_at,
  assigned.started_at + make_interval(secs => assigned.duration_seconds),
  assigned.duration_seconds,
  assigned.distance_meters,
  activity_points.points,
  'territory',
  assigned.started_at + make_interval(secs => assigned.duration_seconds)
FROM assigned
JOIN activity_points USING (activity_id)
ON CONFLICT (id) DO NOTHING;

INSERT INTO territories (
  id,
  user_id,
  activity_id,
  coordinates,
  area_square_meters,
  captured_at,
  created_at
)
SELECT
  definitions.territory_id,
  activities.user_id,
  definitions.activity_id,
  definitions.coordinates,
  definitions.area_square_meters,
  activities.finished_at,
  activities.finished_at
FROM odo_seed_definitions AS definitions
JOIN tracked_activities AS activities
  ON activities.id = definitions.activity_id
ON CONFLICT (id) DO NOTHING;

COMMIT;

SELECT
  territories.id,
  users.email AS owner,
  users.territory_color AS color,
  territories.area_square_meters,
  territories.captured_at
FROM territories
JOIN users ON users.id = territories.user_id
WHERE territories.id::text LIKE 'b0000000-0000-4000-8000-%'
ORDER BY territories.captured_at;
