import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTerritories1794074000000 implements MigrationInterface {
  name = 'CreateTerritories1794074000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "tracked_activities_mode_enum" AS ENUM ('ride', 'territory')`,
    );
    await queryRunner.query(
      `ALTER TABLE "tracked_activities" ADD "mode" "tracked_activities_mode_enum" NOT NULL DEFAULT 'ride'`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD "territory_color" character varying(7)`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_users_territory_color" ON "users" ("territory_color") WHERE "territory_color" IS NOT NULL`,
    );
    await queryRunner.query(`
      CREATE TABLE "territories" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL,
        "activity_id" uuid NOT NULL,
        "coordinates" jsonb NOT NULL,
        "area_square_meters" integer NOT NULL,
        "captured_at" timestamptz NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT "pk_territories" PRIMARY KEY ("id"),
        CONSTRAINT "fk_territories_user" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE,
        CONSTRAINT "fk_territories_activity" FOREIGN KEY ("activity_id") REFERENCES "tracked_activities"("id") ON DELETE CASCADE,
        CONSTRAINT "ck_territories_area" CHECK ("area_square_meters" >= 1000)
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "uq_territories_activity_id" ON "territories" ("activity_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "idx_territories_user_captured_at" ON "territories" ("user_id", "captured_at" DESC)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "territories"`);
    await queryRunner.query(`DROP INDEX "public"."uq_users_territory_color"`);
    await queryRunner.query(
      `ALTER TABLE "users" DROP COLUMN "territory_color"`,
    );
    await queryRunner.query(
      `ALTER TABLE "tracked_activities" DROP COLUMN "mode"`,
    );
    await queryRunner.query(`DROP TYPE "tracked_activities_mode_enum"`);
  }
}
