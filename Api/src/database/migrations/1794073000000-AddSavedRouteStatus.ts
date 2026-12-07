import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSavedRouteStatus1794073000000 implements MigrationInterface {
  name = 'AddSavedRouteStatus1794073000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "saved_routes"
      ADD "status" character varying(20) NOT NULL DEFAULT 'planned',
      ADD "completed_at" timestamptz,
      ADD CONSTRAINT "ck_saved_routes_status"
        CHECK ("status" IN ('planned', 'completed'))
    `);
    await queryRunner.query(`
      UPDATE "saved_routes" AS route
      SET
        "status" = 'completed',
        "completed_at" = completion."finished_at"
      FROM (
        SELECT "planned_route_id", MIN("finished_at") AS "finished_at"
        FROM "tracked_activities"
        WHERE "planned_route_id" IS NOT NULL
        GROUP BY "planned_route_id"
      ) AS completion
      WHERE route."id" = completion."planned_route_id"
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "saved_routes"
      DROP CONSTRAINT "ck_saved_routes_status",
      DROP COLUMN "completed_at",
      DROP COLUMN "status"
    `);
  }
}
