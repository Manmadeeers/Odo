import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSavedRoutes1794070000000 implements MigrationInterface {
  name = 'CreateSavedRoutes1794070000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "saved_routes" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "name" character varying(100) NOT NULL,
        "locations" jsonb NOT NULL,
        "distance_meters" integer NOT NULL,
        "duration_seconds" integer NOT NULL,
        "encoded_polylines" jsonb NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_saved_routes" PRIMARY KEY ("id"),
        CONSTRAINT "fk_saved_routes_user" FOREIGN KEY ("user_id")
          REFERENCES "users"("id") ON DELETE CASCADE
      )
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_saved_routes_user_created_at"
      ON "saved_routes" ("user_id", "created_at")
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."idx_saved_routes_user_created_at"`,
    );
    await queryRunner.query(`DROP TABLE "saved_routes"`);
  }
}
