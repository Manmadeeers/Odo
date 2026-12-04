import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTrackedActivities1794072000000 implements MigrationInterface {
  name = 'CreateTrackedActivities1794072000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "tracked_activities" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "client_id" uuid NOT NULL,
        "user_id" uuid NOT NULL,
        "planned_route_id" uuid,
        "planned_route_name" character varying(100),
        "started_at" timestamptz NOT NULL,
        "finished_at" timestamptz NOT NULL,
        "duration_seconds" integer NOT NULL,
        "distance_meters" integer NOT NULL,
        "points" jsonb NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_tracked_activities" PRIMARY KEY ("id"),
        CONSTRAINT "fk_tracked_activities_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_tracked_activities_planned_route" FOREIGN KEY ("planned_route_id")
          REFERENCES "saved_routes"("id") ON DELETE SET NULL,
        CONSTRAINT "ck_tracked_activities_duration" CHECK ("duration_seconds" >= 0),
        CONSTRAINT "ck_tracked_activities_distance" CHECK ("distance_meters" >= 0)
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX "uq_tracked_activities_user_client_id"
      ON "tracked_activities" ("user_id", "client_id")
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_tracked_activities_user_started_at"
      ON "tracked_activities" ("user_id", "started_at" DESC)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."idx_tracked_activities_user_started_at"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."uq_tracked_activities_user_client_id"`,
    );
    await queryRunner.query(`DROP TABLE "tracked_activities"`);
  }
}
