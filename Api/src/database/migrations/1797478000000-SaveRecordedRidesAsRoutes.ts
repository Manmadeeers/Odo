import type { MigrationInterface, QueryRunner } from 'typeorm';

const insertRecordedRoutes = (
  source: 'tracked_activities' | 'new_activities',
) => `
  INSERT INTO "saved_routes" (
    "id", "user_id", "name", "locations", "distance_meters",
    "duration_seconds", "encoded_polylines", "status", "completed_at", "created_at"
  )
  SELECT
    activity."id",
    activity."user_id",
    'Recorded ride · ' ||
      to_char(activity."started_at" AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI') || ' UTC',
    track.locations,
    activity."distance_meters",
    activity."duration_seconds",
    jsonb_build_array(ST_AsEncodedPolyline(ST_SetSRID(track.line, 4326), 6)),
    'completed',
    activity."finished_at",
    activity."finished_at"
  FROM "${source}" AS activity
  CROSS JOIN LATERAL (
    SELECT
      jsonb_agg(
        jsonb_build_object('lat', point->'lat', 'lon', point->'lon')
        ORDER BY sample_index
      ) FILTER (WHERE sample_index IN (1, jsonb_array_length(activity."points"))) AS locations,
      ST_MakeLine(ST_MakePoint(
        (point->>'lon')::double precision,
        (point->>'lat')::double precision
      ) ORDER BY sample_index) AS line
    FROM jsonb_array_elements(
      -- A LineString needs two vertices even for a one-point recording.
      CASE WHEN jsonb_array_length(activity."points") = 1
        THEN activity."points" || activity."points"
        ELSE activity."points"
      END
    ) WITH ORDINALITY AS sample(point, sample_index)
  ) AS track
  WHERE activity."mode" = 'ride'
    AND activity."planned_route_id" IS NULL
    AND activity."planned_route_name" IS NULL
    AND track.locations IS NOT NULL
  ON CONFLICT ("id") DO NOTHING
`;

export class SaveRecordedRidesAsRoutes1797478000000 implements MigrationInterface {
  name = 'SaveRecordedRidesAsRoutes1797478000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE FUNCTION save_recorded_rides_as_routes() RETURNS trigger
      LANGUAGE plpgsql AS $$
      BEGIN
        ${insertRecordedRoutes('new_activities')};
        RETURN NULL;
      END;
      $$
    `);
    // Install first to cover uploads from the old API during a rolling deploy.
    await queryRunner.query(`
      CREATE TRIGGER save_recorded_rides_as_routes
      AFTER INSERT ON "tracked_activities"
      REFERENCING NEW TABLE AS "new_activities"
      FOR EACH STATEMENT EXECUTE FUNCTION save_recorded_rides_as_routes()
    `);
    // A deleted planned route can leave a null ID while its name is retained.
    await queryRunner.query(insertRecordedRoutes('tracked_activities'));
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TRIGGER save_recorded_rides_as_routes ON "tracked_activities"
    `);
    await queryRunner.query('DROP FUNCTION save_recorded_rides_as_routes()');
    // Keep saved routes that users may have shared or followed since creation.
  }
}
