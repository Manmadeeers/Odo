import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRouteSharing1794071000000 implements MigrationInterface {
  name = 'AddRouteSharing1794071000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "saved_routes"
      ADD "is_shared" boolean NOT NULL DEFAULT false,
      ADD "shared_at" timestamptz
    `);
    await queryRunner.query(`
      CREATE INDEX "idx_saved_routes_shared_at"
      ON "saved_routes" ("shared_at" DESC)
      WHERE "is_shared" = true
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."idx_saved_routes_shared_at"`);
    await queryRunner.query(`
      ALTER TABLE "saved_routes"
      DROP COLUMN "shared_at",
      DROP COLUMN "is_shared"
    `);
  }
}
